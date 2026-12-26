// Disegna le tile SVG della mappa offline a partire dall'estratto OpenStreetMap.
// Sono file nostri: il precaricamento offline delle tile di openstreetmap.org è vietato dalle loro condizioni d'uso.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = fileURLToPath(new URL('..', import.meta.url));
const destinazione = `${radice}apps/pwa/public/tile/roma-centro`;
const ZOOM = [15, 16, 17, 18];
const LATO = 256;

if (existsSync(`${destinazione}/completo`)) process.exit(0);

const mappa = JSON.parse(readFileSync(`${radice}contenuti/mappa/roma-centro.json`, 'utf8'));

const proietta = ([lat, lng], z) => {
  const n = LATO * 2 ** z;
  const rad = (lat * Math.PI) / 180;
  return [((lng + 180) / 360) * n, ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n];
};
const sicuro = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const LARGHEZZA = { primary: 9, secondary: 8, tertiary: 7, residential: 5, living_street: 5, unclassified: 5, pedestrian: 5, service: 3, footway: 2, path: 2 };
let totale = 0;

for (const z of ZOOM) {
  const scala = 2 ** (z - 17);
  const area = (tipo, punti) => ({ tipo, punti: punti.map((p) => proietta(p, z)) });
  const elementi = [
    ...mappa.verde.map((p) => area('v', p)),
    ...mappa.piazze.map((p) => area('p', p)),
    ...mappa.strade.map((s) => ({ ...area('s', s.p), larghezza: Math.max(0.6, (LARGHEZZA[s.tipo] ?? 2) * scala) })),
    ...mappa.edifici.map((p) => area('e', p)),
    ...mappa.acqua.map((p) => area('a', p)),
  ];
  // Un'etichetta per nome, sul tratto più lungo e solo se ci sta.
  if (z >= 17) {
    const migliori = new Map();
    for (const s of mappa.strade.filter((x) => x.nome)) {
      const p = s.p.map((q) => proietta(q, z));
      const [a, b] = [p[0], p.at(-1)];
      const lunghezza = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (lunghezza > (migliori.get(s.nome)?.lunghezza ?? s.nome.length * 5.5)) migliori.set(s.nome, { a, b, lunghezza });
    }
    for (const [nome, { a, b, lunghezza }] of migliori) {
      let angolo = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      if (angolo > 90) angolo -= 180;
      if (angolo < -90) angolo += 180;
      elementi.push({ tipo: 't', nome, angolo, centro: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], punti: [a, b], lunghezza });
    }
  }
  for (const e of elementi) {
    const xs = e.punti.map((p) => p[0]);
    const ys = e.punti.map((p) => p[1]);
    e.riquadro = [Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12];
  }

  const { sud, ovest, nord, est } = mappa.limiti;
  const [x0, y0] = proietta([nord, ovest], z).map((v) => Math.floor(v / LATO));
  const [x1, y1] = proietta([sud, est], z).map((v) => Math.floor(v / LATO));
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const [ox, oy] = [x * LATO, y * LATO];
      const visibili = elementi.filter(({ riquadro: r }) => r[0] < ox + LATO && r[2] > ox && r[1] < oy + LATO && r[3] > oy);
      const traccia = (punti) => punti.map(([px, py], i) => `${i ? 'L' : 'M'}${(px - ox).toFixed(1)} ${(py - oy).toFixed(1)}`).join('');
      const corpo = visibili.map((e) => {
        if (e.tipo === 's') return `<path class="s" stroke-width="${e.larghezza.toFixed(1)}" d="${traccia(e.punti)}"/>`;
        if (e.tipo === 't') {
          const [cx, cy] = [(e.centro[0] - ox).toFixed(1), (e.centro[1] - oy).toFixed(1)];
          return `<text x="${cx}" y="${cy}" dy="3" transform="rotate(${e.angolo.toFixed(1)} ${cx} ${cy})">${sicuro(e.nome)}</text>`;
        }
        return `<path class="${e.tipo}" d="${traccia(e.punti)}z"/>`;
      }).join('');
      const file = `${destinazione}/${z}/${x}/${y}.svg`;
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><style>`
        + '.e{fill:#d3dae1;stroke:#bcc6d0;stroke-width:.6}.s{fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round}'
        + '.p{fill:#fff}.v{fill:#cfe3cf}.a{fill:#9cc7e2}'
        + 'text{font:10px sans-serif;fill:#44525f;text-anchor:middle;paint-order:stroke;stroke:#fff;stroke-width:2.5px}'
        + `</style><rect width="256" height="256" fill="#eceff2"/>${corpo}</svg>`);
      totale++;
    }
  }
}
writeFileSync(`${destinazione}/completo`, '');
console.log(`Generate ${totale} tile`);
