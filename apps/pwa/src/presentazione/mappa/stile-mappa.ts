import type { MappaItinerario, PuntoDiInteresse } from '@herithunt/regole';
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';

const COLORI = {
  terra: '#2b4049', mare: '#0f3341', riva: '#5fa3ad', piazza: '#52686a', verde: '#35523f', strada: '#4b6468', stradaPrincipale: '#7f8f86',
  ferrovia: '#1b2c30', edificio: '#688093', edificioScoperto: '#efd9a8', nome: '#f3ead6', alone: '#17282d',
};

const COLORE_CERCHIO: ExpressionSpecification = ['match', ['get', 'tipo'],
  'bloccata', '#d8c9a6', 'disponibile', '#ffcf73', 'inCorso', '#ffcf73', 'giocatore', '#8fd6e0', '#d9a441'];

/** Costa barese semplificata: disegna la terra oltre il bordo delle tile, visibile all'orizzonte con la mappa inclinata. */
const COSTA: [number, number][] = [
  [16.6, 41.17], [16.808, 41.141], [16.838, 41.1382], [16.902, 41.1169], [16.93, 41.1108], [16.98, 41.0947], [17.03, 41.0831], [17.2, 41.04],
];

/** Raggio, in metri, della zona che si illumina quando la squadra raggiunge un luogo. */
const RAGGIO_SCOPERTA = 170;
/** Gli edifici veri si nascondono dove sorge un monumento 3D. */
const SPAZIO_MONUMENTO = 26;

const multipunto = (coordinate: [number, number][]): ExpressionSpecification =>
  ['distance', { type: 'MultiPoint', coordinates: coordinate }] as unknown as ExpressionSpecification;

/** La città parte fredda, come di notte: le case intorno ai luoghi raggiunti si accendono del colore della pietra. */
export function coloreEdifici(raggiunti: PuntoDiInteresse[]): ExpressionSpecification | string {
  if (raggiunti.length === 0) return COLORI.edificio;
  const distanza = multipunto(raggiunti.map((p) => [p.monumento.lng, p.monumento.lat]));
  return ['interpolate', ['linear'], distanza, RAGGIO_SCOPERTA * 0.6, COLORI.edificioScoperto, RAGGIO_SCOPERTA, COLORI.edificio];
}

export function filtroEdifici(punti: PuntoDiInteresse[]): ExpressionSpecification {
  if (punti.length === 0) return ['literal', true] as unknown as ExpressionSpecification;
  return ['>', multipunto(punti.map((p) => [p.monumento.lng, p.monumento.lat])), SPAZIO_MONUMENTO];
}

/** Stile della mappa: colori della pietra e del mare, edifici in rilievo. I caratteri li disegna il browser. */
export function creaStile({ urlTile, zoomMin, zoomMax, limiti }: MappaItinerario): StyleSpecification {
  const larghezza = (base: number): ExpressionSpecification => ['interpolate', ['exponential', 2], ['zoom'], 14, base / 4, 18, base * 4];
  const oltreIlBordo: [number, number][] = [
    ...COSTA.filter(([lng]) => lng <= limiti.ovest), [limiti.ovest, limiti.nord], [limiti.est, limiti.nord], ...COSTA.filter(([lng]) => lng >= limiti.est),
    [17.2, 40.9], [16.6, 40.9], COSTA[0],
  ];
  return {
    version: 8,
    light: { anchor: 'map', position: [1.4, 235, 45], color: '#f6f1e6', intensity: 0.42 },
    sources: {
      citta: {
        type: 'vector', tiles: [new URL(urlTile, location.origin).href.replace(/%7B/g, '{').replace(/%7D/g, '}')],
        minzoom: zoomMin, maxzoom: zoomMax, bounds: [limiti.ovest, limiti.sud, limiti.est, limiti.nord],
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
      terra: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [oltreIlBordo] } } },
      cerchi: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'mare-aperto', type: 'background', paint: { 'background-color': COLORI.mare } },
      { id: 'terra', type: 'fill', source: 'terra', paint: { 'fill-color': COLORI.terra } },
      { id: 'verde', type: 'fill', source: 'citta', 'source-layer': 'verde', paint: { 'fill-color': COLORI.verde } },
      { id: 'piazze', type: 'fill', source: 'citta', 'source-layer': 'piazze', paint: { 'fill-color': COLORI.piazza } },
      { id: 'mare', type: 'fill', source: 'citta', 'source-layer': 'mare', paint: { 'fill-color': COLORI.mare } },
      {
        id: 'riva', type: 'line', source: 'citta', 'source-layer': 'mare',
        paint: { 'line-color': COLORI.riva, 'line-width': larghezza(9), 'line-blur': larghezza(8), 'line-opacity': 0.55 },
      },
      { id: 'pontili', type: 'fill', source: 'citta', 'source-layer': 'pontili', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': COLORI.piazza } },
      { id: 'pontili-lineari', type: 'line', source: 'citta', 'source-layer': 'pontili', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': COLORI.piazza, 'line-width': larghezza(4) } },
      {
        id: 'strade', type: 'line', source: 'citta', 'source-layer': 'strade', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['match', ['get', 'importanza'], 1, COLORI.stradaPrincipale, COLORI.strada],
          'line-width': ['interpolate', ['exponential', 2], ['zoom'],
            14, ['match', ['get', 'importanza'], 1, 2.6, 2, 1.4, 0.4], 18, ['match', ['get', 'importanza'], 1, 34, 2, 20, 6]],
        },
      },
      { id: 'ferrovia', type: 'line', source: 'citta', 'source-layer': 'ferrovia', paint: { 'line-color': COLORI.ferrovia, 'line-width': larghezza(1.6) } },
      // Aree di sblocco delle tappe e incertezza della posizione del giocatore
      { id: 'cerchi', type: 'fill', source: 'cerchi', paint: { 'fill-color': COLORE_CERCHIO, 'fill-opacity': 0.24 } },
      { id: 'bordi-cerchi', type: 'line', source: 'cerchi', paint: { 'line-color': COLORE_CERCHIO, 'line-width': 2.5 } },
      {
        id: 'edifici', type: 'fill-extrusion', source: 'citta', 'source-layer': 'edifici',
        paint: { 'fill-extrusion-color': COLORI.edificio, 'fill-extrusion-height': ['get', 'altezza'], 'fill-extrusion-vertical-gradient': true },
      },
      {
        id: 'nomi-strade', type: 'symbol', source: 'citta', 'source-layer': 'strade', minzoom: 15.6, filter: ['has', 'nome'],
        layout: { 'symbol-placement': 'line', 'text-field': ['get', 'nome'], 'text-font': ['Alegreya Sans'], 'text-size': 13, 'text-letter-spacing': 0.04 },
        paint: { 'text-color': COLORI.nome, 'text-halo-color': COLORI.alone, 'text-halo-width': 1.4 },
      },
    ],
  };
}
