// Converte gli estratti OpenStreetMap (.osm) di una città nel JSON compatto da cui si generano le tile.
// Uso: node scripts/estrai-mappa.mjs <cartella con i file .osm> contenuti/mappa/bari.json
// Gli estratti si scaricano a riquadri, perché ogni richiesta è limitata a 50.000 nodi:
//   https://api.openstreetmap.org/api/0.6/map?bbox=16.8620,41.1215,16.8700,41.1265
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LIMITI = { sud: 41.106, ovest: 16.838, nord: 41.141, est: 16.902 };

const [, , cartella, uscita] = process.argv;
if (!cartella || !uscita) throw new Error('Uso: estrai-mappa.mjs <cartella> <file.json>');

const attributo = (testo, nome) => testo.match(new RegExp(`(?:^| )${nome}="([^"]*)"`))?.[1];
const decodifica = (s) => s.replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
const leggiTag = (corpo) =>
  Object.fromEntries([...corpo.matchAll(/<tag k="([^"]*)" v="([^"]*)"/g)].map((m) => [m[1], decodifica(m[2])]));

// 1. Lettura. I riquadri vicini ripetono gli elementi sul confine: le mappe per id li tengono una volta sola.
const nodi = new Map();
const linee = new Map();
const relazioni = new Map();
for (const file of readdirSync(cartella).filter((f) => f.endsWith('.osm'))) {
  const xml = readFileSync(join(cartella, file), 'utf8');
  for (const [, a] of xml.matchAll(/<node ([^>]*)>/g)) {
    nodi.set(attributo(a, 'id'), [Number(attributo(a, 'lon')), Number(attributo(a, 'lat'))]);
  }
  for (const [, a, corpo] of xml.matchAll(/<way ([^>]*)>([\s\S]*?)<\/way>/g)) {
    linee.set(attributo(a, 'id'), { nodi: [...corpo.matchAll(/<nd ref="(\d+)"/g)].map((n) => n[1]), tag: leggiTag(corpo) });
  }
  for (const [, a, corpo] of xml.matchAll(/<relation ([^>]*)>([\s\S]*?)<\/relation>/g)) {
    const membri = [...corpo.matchAll(/<member type="way" ref="(\d+)" role="([^"]*)"/g)].map(([, id, ruolo]) => ({ id, ruolo }));
    relazioni.set(attributo(a, 'id'), { membri, tag: leggiTag(corpo) });
  }
}

const punti = (ids) => ids.map((id) => nodi.get(id)).filter(Boolean).map(([x, y]) => [Number(x.toFixed(5)), Number(y.toFixed(5))]);

/** Unisce tratti con un estremo in comune. */
function unisci(tratti) {
  const resto = tratti.map((t) => [...t]);
  const catene = [];
  while (resto.length > 0) {
    let catena = resto.pop();
    for (let i = 0; i < resto.length; i++) {
      const t = resto[i];
      if (t[0] === catena.at(-1)) catena = [...catena, ...t.slice(1)];
      else if (t.at(-1) === catena[0]) catena = [...t, ...catena.slice(1)];
      else if (t.at(-1) === catena.at(-1)) catena = [...catena, ...t.reverse().slice(1)];
      else if (t[0] === catena[0]) catena = [...t.reverse(), ...catena.slice(1)];
      else continue;
      resto.splice(i, 1);
      i = -1;
    }
    catene.push(catena);
  }
  return catene;
}

// 2. Aree: poligoni semplici e relazioni con contorni esterni e cortili.
const aree = [];
const contorniDiRelazioni = new Set();
for (const [id, { membri, tag }] of relazioni) {
  if (tag.type !== 'multipolygon' || !(tag.building || tag.leisure || tag.landuse || tag.natural)) continue;
  const anelli = (ruolo) => unisci(membri.filter((m) => m.ruolo === ruolo).flatMap((m) => linee.get(m.id)?.nodi.length ? [linee.get(m.id).nodi] : []))
    .filter((a) => a[0] === a.at(-1)).map(punti);
  const [esterni, interni] = [anelli('outer'), anelli('inner')];
  esterni.forEach((esterno) => aree.push({ id, tag, anelli: esterni.length === 1 ? [esterno, ...interni] : [esterno] }));
  if (esterni.length > 0 && tag.building) membri.filter((m) => m.ruolo === 'outer').forEach((m) => contorniDiRelazioni.add(m.id));
}
for (const [id, { nodi: n, tag }] of linee) {
  if (n.length > 3 && n[0] === n.at(-1) && !contorniDiRelazioni.has(id)) aree.push({ id, tag, anelli: [punti(n)] });
}

/** Altezza in metri: dai piani se indicati, altrimenti verosimile e sempre uguale per lo stesso edificio. */
function altezza(id, tag) {
  if (Number(tag.height)) return Math.round(Number(tag.height));
  if (Number(tag['building:levels'])) return Math.round(Number(tag['building:levels']) * 3.4);
  return 8 + (Number(id) % 6) * 2;
}

const mappa = {
  attribuzione: '© OpenStreetMap contributors (ODbL)', limiti: LIMITI,
  mare: [], pontili: [], piazze: [], verde: [], edifici: [], strade: [], ferrovia: [],
};
for (const { id, tag, anelli } of aree) {
  if (tag.building && tag.building !== 'no') mappa.edifici.push({ a: anelli, h: altezza(id, tag) });
  else if (['pier', 'breakwater', 'groyne'].includes(tag.man_made)) mappa.pontili.push(anelli);
  else if (tag.highway === 'pedestrian' || (tag.highway && tag.area === 'yes')) mappa.piazze.push(anelli);
  else if (['park', 'garden', 'pitch'].includes(tag.leisure) || ['grass', 'meadow', 'village_green'].includes(tag.landuse)) mappa.verde.push(anelli);
  else if (tag.natural === 'beach') mappa.piazze.push(anelli);
}

const IMPORTANZA = {
  motorway: 1, trunk: 1, primary: 1, secondary: 1, tertiary: 2, unclassified: 2, residential: 2, living_street: 2, pedestrian: 2,
  service: 3, footway: 3, path: 3, steps: 3, cycleway: 3,
};
for (const { nodi: n, tag } of linee.values()) {
  const chiusa = n[0] === n.at(-1);
  if (IMPORTANZA[tag.highway] && !(chiusa && (tag.area === 'yes' || tag.highway === 'pedestrian'))) {
    mappa.strade.push({ c: punti(n), i: IMPORTANZA[tag.highway], ...(tag.name && IMPORTANZA[tag.highway] < 3 && { n: tag.name }) });
  } else if (tag.railway === 'rail') mappa.ferrovia.push(punti(n));
  else if (tag.man_made && !chiusa && ['pier', 'breakwater', 'groyne'].includes(tag.man_made)) mappa.pontili.push(punti(n));
}

// 3. Mare: in OpenStreetMap la linea di costa ha sempre il mare a destra. Qui va da est a ovest,
// quindi per ottenere un'area basta chiuderla passando a nord, fuori dalla mappa.
const [costa] = unisci([...linee.values()].filter((l) => l.tag.natural === 'coastline').map((l) => l.nodi)).sort((a, b) => b.length - a.length);
const riva = punti(costa);
if (riva[0][0] < riva.at(-1)[0]) riva.reverse();
mappa.mare.push([[...riva, [riva.at(-1)[0], LIMITI.nord + 0.05], [riva[0][0], LIMITI.nord + 0.05], riva[0]]]);

writeFileSync(uscita, JSON.stringify(mappa));
console.log(Object.fromEntries(Object.entries(mappa).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])));
console.log('Costa da', riva[0], 'a', riva.at(-1));
