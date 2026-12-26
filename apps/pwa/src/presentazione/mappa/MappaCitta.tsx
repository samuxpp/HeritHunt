import type { MappaItinerario } from '@herithunt/regole';
import type { Feature, FeatureCollection } from 'geojson';
import { AttributionControl, type GeoJSONSource, LngLatBounds, Map as MappaGL, Marker, setWorkerUrl } from 'maplibre-gl';
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import type { DatiMissione, StatoMissione } from '../../persistenza/repository-dati';
import type { Posizione } from '../../servizi/strategie-gps';
import { Icona } from '../Icona';
import { LivelloMonumenti } from './livello-monumenti';
import { coloreEdifici, creaStile, filtroEdifici } from './stile-mappa';

setWorkerUrl(urlWorker);

const VISTA = { pitch: 55, bearing: 18 };
const ZOOM_TAPPA = 17;
/** Sopra questo zoom c'è posto per scrivere i nomi accanto ai segnaposto. */
const ZOOM_NOMI = 15.9;

const STATO_BREVE: Record<StatoMissione, string> = {
  bloccata: 'da raggiungere', disponibile: 'sbloccata', inCorso: 'in corso', completata: 'completata', sincronizzata: 'completata',
};

type Margini = Record<'left' | 'right' | 'top' | 'bottom', number>;

interface Props {
  mappa: MappaItinerario;
  missioni: DatiMissione[];
  posizione?: Posizione;
  /** PoI da inquadrare; se il giocatore c'è appena arrivato la vista si dispone davanti alla facciata. */
  obiettivo?: string;
  arrivo?: string;
  /** Parte dello schermo coperta dai pannelli: il centro della mappa si sposta di conseguenza. */
  margini: Margini;
  scegli: (idPoi: string) => void;
}

export function MappaCitta({ mappa, missioni, posizione, obiettivo, arrivo, margini, scegli }: Props) {
  const contenitore = useRef<HTMLDivElement>(null);
  const [istanza, setIstanza] = useState<{ mappa: MappaGL; monumenti: LivelloMonumenti }>();
  const [senzaWebGL, setSenzaWebGL] = useState(false);
  const ultimi = useRef({ missioni, posizione, margini, scegli });
  useEffect(() => { ultimi.current = { missioni, posizione, margini, scegli }; });

  useEffect(() => {
    const { sud, ovest, nord, est } = mappa.limiti;
    let nuova: MappaGL;
    try {
      nuova = new MappaGL({
        container: contenitore.current!, style: creaStile(mappa), attributionControl: false,
        bounds: [ovest, sud, est, nord], maxBounds: [ovest, sud, est, nord], ...VISTA, maxPitch: 65,
        minZoom: mappa.zoomMin, maxZoom: 19, pixelRatio: Math.min(devicePixelRatio, 2), // oltre 2 costa batteria senza vedersi
        locale: { 'Map.Title': 'Mappa di gioco' },
      });
    } catch {
      setSenzaWebGL(true);
      return;
    }
    nuova.addControl(new AttributionControl({ compact: true }), 'top-right');
    const monumenti = new LivelloMonumenti({ lat: (sud + nord) / 2, lng: (ovest + est) / 2 });
    nuova.once('load', () => {
      nuova.addLayer(monumenti);
      setIstanza({ mappa: nuova, monumenti });
    });
    const mostraNomi = () => nuova.getContainer().toggleAttribute('data-nomi', nuova.getZoom() >= ZOOM_NOMI);
    nuova.on('zoom', mostraNomi);
    return () => { setIstanza(undefined); nuova.remove(); };
  }, [mappa]);

  useEffect(() => { istanza?.mappa.setPadding(margini); }, [istanza, margini]);

  // Monumenti, luci della città e segnaposto seguono lo stato delle missioni.
  useEffect(() => {
    if (!istanza) return;
    const { mappa: carta, monumenti } = istanza;
    monumenti.aggiorna(missioni);
    carta.setFilter('edifici', filtroEdifici(missioni.map((m) => m.poi)));
    carta.setPaintProperty('edifici', 'fill-extrusion-color', coloreEdifici(missioni.filter((m) => m.stato !== 'bloccata').map((m) => m.poi)));
    const segnaposto = missioni.map((missione) => new Marker({ element: creaSegnaposto(missione, ultimi.current.scegli), anchor: 'top' })
      .setLngLat(missione.poi.monumento).addTo(carta));
    return () => segnaposto.forEach((s) => s.remove());
  }, [istanza, missioni]);

  useEffect(() => {
    const cerchi = missioni.map(({ poi: { geofence }, stato }) => cerchio(geofence, geofence.raggioMetri, stato));
    if (posizione) cerchi.push(cerchio(posizione, posizione.accuratezza, 'giocatore'));
    void istanza?.mappa.getSource<GeoJSONSource>('cerchi')?.setData({ type: 'FeatureCollection', features: cerchi } satisfies FeatureCollection);
  }, [istanza, missioni, posizione]);

  // All'apertura inquadra tutte le tappe; poi la vista resta quella scelta dal giocatore.
  const inquadrata = useRef<MappaGL>(null);
  useEffect(() => {
    if (!istanza || inquadrata.current === istanza.mappa || missioni.length === 0) return;
    inquadrata.current = istanza.mappa;
    inquadraTutto(istanza.mappa, missioni, 0);
  }, [istanza, missioni]);

  useEffect(() => {
    const poi = ultimi.current.missioni.find((m) => m.poi.id === obiettivo)?.poi;
    if (!istanza || !poi) return;
    const davanti = { pitch: 60, bearing: (poi.monumento.direzione + 180 + 25) % 360, duration: 2400 };
    istanza.mappa.easeTo({
      center: poi.monumento, zoom: Math.max(istanza.mappa.getZoom(), ZOOM_TAPPA),
      ...(arrivo === obiettivo ? davanti : { duration: 1200 }),
    });
  }, [istanza, obiettivo, arrivo]);

  const giocatore = useRef<Marker>(null);
  useEffect(() => {
    if (!posizione) giocatore.current?.remove();
    if (!istanza || !posizione) return;
    const { mappa: carta } = istanza;
    if (!giocatore.current) {
      const elemento = document.createElement('div');
      elemento.className = 'giocatore';
      elemento.ariaLabel = 'La tua posizione';
      giocatore.current = new Marker({ element: elemento });
    }
    giocatore.current.setLngLat(posizione).addTo(carta);
    // Con una tappa inquadrata la mappa resta ferma lì; altrimenti segue chi cammina.
    if (!obiettivo && !carta.isMoving() && !visibile(carta, posizione, ultimi.current.margini)) {
      carta.easeTo({ center: posizione, duration: 800 });
    }
  }, [istanza, posizione, obiettivo]);

  const carta = istanza?.mappa;
  return (
    <>
      <div ref={contenitore} className="mappa" />
      {senzaWebGL && (
        <p className="avviso senza-mappa">Questo dispositivo non riesce a disegnare la mappa 3D. Puoi giocare lo stesso dall’elenco delle tappe.</p>
      )}
      <div className="comandi-mappa">
        <button type="button" title="Mostra tutte le tappe" aria-label="Mostra tutte le tappe" onClick={() => carta && inquadraTutto(carta, missioni, 1200)}><Icona nome="panoramica" /></button>
        <button
          type="button" title="Vai alla mia posizione" aria-label="Vai alla mia posizione" disabled={!posizione}
          onClick={() => posizione && carta?.easeTo({ center: posizione, zoom: ZOOM_TAPPA })}
        ><Icona nome="posizione" /></button>
        <button type="button" className="solo-spazio" title="Ingrandisci" aria-label="Ingrandisci" onClick={() => carta?.zoomIn()}><Icona nome="piu" /></button>
        <button type="button" className="solo-spazio" title="Riduci" aria-label="Riduci" onClick={() => carta?.zoomOut()}><Icona nome="meno" /></button>
        <button type="button" className="solo-largo" title="Ruota la mappa" aria-label="Ruota la mappa" onClick={() => carta?.easeTo({ bearing: carta.getBearing() + 45 })}><Icona nome="ruota" /></button>
      </div>
    </>
  );
}

function inquadraTutto(carta: MappaGL, missioni: DatiMissione[], duration: number) {
  const limiti = missioni.reduce((area, { poi }) => area.extend(poi.monumento), new LngLatBounds());
  const camera = carta.cameraForBounds(limiti, VISTA);
  if (camera) carta.easeTo({ ...VISTA, center: limiti.getCenter(), zoom: Math.max(camera.zoom ?? 0, carta.getMinZoom()), duration });
}

function visibile(carta: MappaGL, posizione: Posizione, margini: Margini): boolean {
  const { x, y } = carta.project(posizione);
  const { clientWidth, clientHeight } = carta.getContainer();
  return x > margini.left && x < clientWidth - margini.right && y > margini.top && y < clientHeight - margini.bottom;
}

function cerchio(centro: { lat: number; lng: number }, raggioMetri: number, tipo: string): Feature {
  const LATI = 40;
  const raggioLat = raggioMetri / 111_195;
  const raggioLng = raggioLat / Math.cos((centro.lat * Math.PI) / 180);
  const bordo = Array.from({ length: LATI + 1 }, (_, i) => {
    const angolo = (i / LATI) * 2 * Math.PI;
    return [centro.lng + raggioLng * Math.cos(angolo), centro.lat + raggioLat * Math.sin(angolo)];
  });
  return { type: 'Feature', properties: { tipo }, geometry: { type: 'Polygon', coordinates: [bordo] } };
}

function creaSegnaposto({ poi, stato }: DatiMissione, scegli: (idPoi: string) => void): HTMLButtonElement {
  const pulsante = document.createElement('button');
  pulsante.type = 'button';
  pulsante.className = 'segnaposto';
  pulsante.dataset.stato = stato;
  pulsante.ariaLabel = `Tappa ${poi.ordine}, ${poi.nome}: ${STATO_BREVE[stato]}`;
  const [numero, nome] = [document.createElement('span'), document.createElement('span')];
  numero.className = 'numero';
  numero.textContent = String(poi.ordine);
  nome.className = 'nome';
  nome.textContent = poi.nome; // i testi arrivano dal back-office: mai inserirli come HTML
  pulsante.append(numero, nome);
  pulsante.addEventListener('click', (evento) => { evento.stopPropagation(); scegli(poi.id); });
  return pulsante;
}
