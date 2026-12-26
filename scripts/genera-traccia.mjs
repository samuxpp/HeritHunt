// Crea la passeggiata simulata tra le tappe dell'itinerario demo, seguendo le strade della mappa (algoritmo di Dijkstra).
// Uso: node scripts/genera-traccia.mjs   (va rilanciato solo se cambiano le tappe)
import { readFileSync, writeFileSync } from 'node:fs';
import { PUNTI_DEMO } from '../apps/server/src/dati-demo/itinerario-demo.ts';

const PASSO_METRI = 16;
const LETTURE_DI_SOSTA = 4;

const { strade } = JSON.parse(readFileSync('contenuti/mappa/bari.json', 'utf8'));
const METRI_PER_GRADO = 111_195;
const metri = ([x1, y1], [x2, y2]) =>
  Math.hypot((x2 - x1) * METRI_PER_GRADO * Math.cos((y1 * Math.PI) / 180), (y2 - y1) * METRI_PER_GRADO);

const vicini = new Map();
const collega = (a, b) => vicini.set(String(a), [...(vicini.get(String(a)) ?? []), b]);
for (const { c } of strade) {
  for (let i = 1; i < c.length; i++) {
    collega(c[i - 1], c[i]);
    collega(c[i], c[i - 1]);
  }
}
const incroci = [...vicini.keys()].map((k) => k.split(',').map(Number));

/** Punti raggiungibili a piedi da «partenza», con la distanza e il punto precedente. */
function esplora(partenza) {
  const distanze = new Map([[String(partenza), 0]]);
  const precedenti = new Map();
  const daVisitare = [[0, partenza]];
  while (daVisitare.length > 0) {
    daVisitare.sort((a, b) => b[0] - a[0]);
    const [distanza, punto] = daVisitare.pop();
    if (distanza > distanze.get(String(punto))) continue;
    for (const altro of vicini.get(String(punto))) {
      const totale = distanza + metri(punto, altro);
      if (totale >= (distanze.get(String(altro)) ?? 2500)) continue;
      distanze.set(String(altro), totale);
      precedenti.set(String(altro), punto);
      daVisitare.push([totale, altro]);
    }
  }
  return { distanze, precedenti };
}

const cammino = [];
let posizione = incroci.toSorted((a, b) => metri(a, [16.8645, 41.1268]) - metri(b, [16.8645, 41.1268]))[0];
for (const { nome, geofence } of PUNTI_DEMO) {
  const { distanze, precedenti } = esplora(posizione);
  const centro = [geofence.lng, geofence.lat];
  const arrivo = incroci.filter((p) => distanze.has(String(p))).sort((a, b) => metri(a, centro) - metri(b, centro))[0];
  const tratto = [arrivo];
  while (String(tratto[0]) !== String(posizione)) tratto.unshift(precedenti.get(String(tratto[0])));
  console.log(`${nome}: ${Math.round(distanze.get(String(arrivo)))} m, sosta a ${Math.round(metri(arrivo, centro))} m dal centro`);
  cammino.push(tratto);
  posizione = arrivo;
}

const letture = [];
const aggiungi = ([lng, lat], accuratezza) => letture.push([Number(lat.toFixed(6)), Number(lng.toFixed(6)), accuratezza]);
for (const tratto of cammino) {
  let avanzo = 0;
  for (let i = 1; i < tratto.length; i++) {
    const [a, b] = [tratto[i - 1], tratto[i]];
    const lunghezza = metri(a, b);
    for (let d = avanzo; d < lunghezza; d += PASSO_METRI) {
      aggiungi([a[0] + ((b[0] - a[0]) * d) / lunghezza, a[1] + ((b[1] - a[1]) * d) / lunghezza], 8);
    }
    avanzo = (Math.ceil((lunghezza - avanzo) / PASSO_METRI) * PASSO_METRI + avanzo) - lunghezza;
  }
  for (let i = 0; i < LETTURE_DI_SOSTA; i++) aggiungi(tratto.at(-1), 6);
}
writeFileSync('apps/pwa/public/tracce/bari.json', JSON.stringify({ descrizione: 'Letture GPS simulate: latitudine, longitudine, accuratezza in metri', letture }));
console.log(`${letture.length} letture`);
