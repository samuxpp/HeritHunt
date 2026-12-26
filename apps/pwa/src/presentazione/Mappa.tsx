import type { MappaItinerario } from '@herithunt/regole';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { DatiMissione } from '../persistenza/repository-dati';
import type { Posizione } from '../servizi/strategie-gps';

export function Mappa({ mappa, missioni, posizione }: { mappa: MappaItinerario; missioni: DatiMissione[]; posizione?: Posizione }) {
  const contenitore = useRef<HTMLDivElement>(null);
  const leaflet = useRef<{ mappa: L.Map; tappe: L.LayerGroup; giocatore: L.LayerGroup }>(null);

  useEffect(() => {
    const { sud, ovest, nord, est } = mappa.limiti;
    const limiti = L.latLngBounds([sud, ovest], [nord, est]);
    const istanza = L.map(contenitore.current!, { minZoom: mappa.zoomMin, maxZoom: mappa.zoomMax, maxBounds: limiti.pad(0.1) });
    L.tileLayer(mappa.urlTile, { bounds: limiti, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(istanza);
    istanza.attributionControl.setPrefix(false);
    istanza.fitBounds(limiti);
    leaflet.current = { mappa: istanza, tappe: L.layerGroup().addTo(istanza), giocatore: L.layerGroup().addTo(istanza) };
    return () => { istanza.remove(); };
  }, [mappa]);

  useEffect(() => {
    const gruppo = leaflet.current!.tappe.clearLayers();
    for (const { poi, stato } of missioni) {
      const centro: L.LatLngTuple = [poi.geofence.lat, poi.geofence.lng];
      L.circle(centro, { radius: poi.geofence.raggioMetri, className: `geofence ${stato}`, interactive: false }).addTo(gruppo);
      L.marker(centro, {
        icon: L.divIcon({ className: `segnaposto ${stato}`, html: String(poi.ordine), iconSize: [28, 28] }),
        title: poi.nome, alt: poi.nome,
      }).bindPopup(L.Util.template('<strong>{nome}</strong><br>{descrizione}', {
        nome: testoSicuro(poi.nome), descrizione: testoSicuro(poi.descrizione),
      })).addTo(gruppo);
    }
  }, [missioni, mappa]);

  // All'apertura inquadra tutte le tappe; poi la vista resta quella scelta dal giocatore.
  const inquadrata = useRef(false);
  useEffect(() => {
    if (inquadrata.current || missioni.length === 0) return;
    inquadrata.current = true;
    leaflet.current!.mappa.fitBounds(L.latLngBounds(missioni.map((m) => [m.poi.geofence.lat, m.poi.geofence.lng])), { padding: [30, 30] });
  }, [missioni]);

  useEffect(() => {
    if (!posizione) return;
    const { mappa: istanza, giocatore } = leaflet.current!;
    const punto: L.LatLngTuple = [posizione.lat, posizione.lng];
    giocatore.clearLayers();
    L.circle(punto, { radius: posizione.accuratezza, className: 'incertezza', interactive: false }).addTo(giocatore);
    L.circleMarker(punto, { radius: 7, className: 'giocatore', interactive: false }).addTo(giocatore);
    if (!istanza.getBounds().pad(-0.2).contains(punto)) istanza.panTo(punto);
  }, [posizione, mappa]);

  return <div ref={contenitore} className="mappa" role="region" aria-label="Mappa dell’itinerario" />;
}

/** I testi arrivano dal back-office: nel popup di Leaflet vanno inseriti come testo, non come HTML. */
function testoSicuro(testo: string): string {
  const elemento = document.createElement('span');
  elemento.textContent = testo;
  return elemento.innerHTML;
}
