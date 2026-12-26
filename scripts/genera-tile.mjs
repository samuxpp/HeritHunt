// Genera le tile vettoriali della mappa offline (formato MVT) dai JSON di contenuti/mappa.
// Sono file nostri: il precaricamento offline delle tile di openstreetmap.org è vietato dalle loro condizioni d'uso.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import GeoJSONVT from 'geojson-vt';
import { fromGeojsonVt } from 'vt-pbf';

/** Lo zoom oltre il massimo si ottiene ingrandendo: le tile vettoriali restano nitide. */
const ZOOM = [14, 15, 16];

const radice = fileURLToPath(new URL('..', import.meta.url));
const elemento = (tipo) => (coordinate, proprieta = {}) => ({ type: 'Feature', properties: proprieta, geometry: { type: tipo, coordinates: coordinate } });
const poligono = elemento('Polygon');
const linea = elemento('LineString');
/** I pontili in OpenStreetMap sono a volte aree e a volte semplici linee. */
const areaOLinea = (c) => (Array.isArray(c[0][0]) ? poligono(c) : linea(c));

const colonna = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z);
const riga = (lat, z) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z);

for (const file of readdirSync(`${radice}contenuti/mappa`).filter((f) => f.endsWith('.json'))) {
  const nome = file.replace('.json', '');
  const destinazione = `${radice}apps/pwa/public/tile/${nome}`;
  if (existsSync(`${destinazione}/completo`)) continue;
  rmSync(destinazione, { recursive: true, force: true });

  const mappa = JSON.parse(readFileSync(`${radice}contenuti/mappa/${file}`, 'utf8'));
  const livelli = {
    mare: mappa.mare.map((a) => poligono(a)),
    pontili: mappa.pontili.map(areaOLinea),
    piazze: mappa.piazze.map((a) => poligono(a)),
    verde: mappa.verde.map((a) => poligono(a)),
    strade: mappa.strade.map((s) => linea(s.c, { importanza: s.i, ...(s.n && { nome: s.n }) })),
    ferrovia: mappa.ferrovia.map((c) => linea(c)),
    edifici: mappa.edifici.map((e) => poligono(e.a, { altezza: e.h })),
  };
  const indici = Object.entries(livelli).map(([livello, features]) => [
    livello, new GeoJSONVT({ type: 'FeatureCollection', features }, { maxZoom: Math.max(...ZOOM), tolerance: 2, buffer: 64 }),
  ]);

  const { sud, ovest, nord, est } = mappa.limiti;
  let totale = 0;
  let byte = 0;
  for (const z of ZOOM) {
    for (let x = colonna(ovest, z); x <= colonna(est, z); x++) {
      for (let y = riga(nord, z); y <= riga(sud, z); y++) {
        const tile = Object.fromEntries(indici.map(([livello, indice]) => [livello, indice.getTile(z, x, y)]).filter(([, t]) => t));
        const percorso = `${destinazione}/${z}/${x}/${y}.pbf`;
        mkdirSync(dirname(percorso), { recursive: true });
        const dati = fromGeojsonVt(tile, { version: 2 });
        writeFileSync(percorso, dati);
        totale++;
        byte += dati.length;
      }
    }
  }
  writeFileSync(`${destinazione}/completo`, '');
  console.log(`${nome}: ${totale} tile, ${(byte / 1024 / 1024).toFixed(1)} MB`);
}
