// Converte un estratto OpenStreetMap (.osm) nel JSON compatto usato per disegnare le tile.
// Uso: node scripts/estrai-mappa.mjs area.osm contenuti/mappa/roma-centro.json
// L'estratto si scarica con:
//   https://api.openstreetmap.org/api/0.6/map?bbox=12.4705,41.8960,12.4850,41.9025
import { readFileSync, writeFileSync } from 'node:fs';

const [, , ingresso, uscita] = process.argv;
if (!ingresso || !uscita) throw new Error('Uso: estrai-mappa.mjs <file.osm> <file.json>');
const xml = readFileSync(ingresso, 'utf8');

const attributo = (testo, nome) => testo.match(new RegExp(` ${nome}="([^"]*)"`))?.[1];
const decodifica = (s) => s.replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
const leggiTag = (corpo) =>
  Object.fromEntries([...corpo.matchAll(/<tag k="([^"]*)" v="([^"]*)"/g)].map((m) => [m[1], decodifica(m[2])]));

const nodi = new Map();
for (const m of xml.matchAll(/<node [^>]*>/g)) {
  nodi.set(attributo(m[0], 'id'), [Number(attributo(m[0], 'lat')), Number(attributo(m[0], 'lon'))]);
}

const linee = new Map();
for (const m of xml.matchAll(/<way ([^>]*)>([\s\S]*?)<\/way>/g)) {
  const punti = [...m[2].matchAll(/<nd ref="(\d+)"/g)].map((n) => nodi.get(n[1])).filter(Boolean);
  linee.set(attributo(` ${m[1]}`, 'id'), { punti, tag: leggiTag(m[2]) });
}
// Gli edifici con cortile sono relazioni: il tag "building" va riportato sul contorno esterno.
for (const m of xml.matchAll(/<relation [^>]*>([\s\S]*?)<\/relation>/g)) {
  const tag = leggiTag(m[1]);
  if (!tag.building) continue;
  for (const membro of m[1].matchAll(/<member type="way" ref="(\d+)" role="outer"/g)) {
    const linea = linee.get(membro[1]);
    if (linea) linea.tag.building ??= tag.building;
  }
}

const compatta = (punti) => punti.map(([lat, lng]) => [Number(lat.toFixed(5)), Number(lng.toFixed(5))]);
const mappa = {
  attribuzione: '© OpenStreetMap contributors (ODbL)',
  limiti: { sud: 41.896, ovest: 12.4705, nord: 41.9025, est: 12.485 },
  edifici: [],
  piazze: [],
  strade: [],
  verde: [],
  acqua: [],
};
for (const { punti, tag } of linee.values()) {
  if (punti.length < 2) continue;
  const p = compatta(punti);
  if (tag.building) mappa.edifici.push(p);
  else if (tag.highway && tag.area === 'yes') mappa.piazze.push(p);
  else if (tag.highway && tag.highway !== 'steps') mappa.strade.push({ tipo: tag.highway, nome: tag.name, p });
  else if (['park', 'garden'].includes(tag.leisure)) mappa.verde.push(p);
  else if (tag.amenity === 'fountain' || tag.natural === 'water') mappa.acqua.push(p);
}
writeFileSync(uscita, JSON.stringify(mappa));
console.log(Object.fromEntries(Object.entries(mappa).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])));
