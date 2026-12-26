import type { MappaItinerario, PacchettoItinerario, VoceIndice } from '@herithunt/regole';
import type { IRepositoryDati } from '../persistenza/repository-dati';

const DOWNLOAD_PARALLELI = 8;

async function scaricaJson<T>(url: string): Promise<T> {
  const risposta = await fetch(url);
  if (!risposta.ok) throw new Error(`${url}: HTTP ${risposta.status}`);
  return risposta.json();
}

/** Indirizzi di tutte le tile che coprono l'area dell'itinerario. */
export function elencaTile({ urlTile, zoomMin, zoomMax, limiti }: MappaItinerario): string[] {
  const colonna = (lng: number, z: number) => Math.floor(((lng + 180) / 360) * 2 ** z);
  const riga = (lat: number, z: number) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z);
  const urls: string[] = [];
  for (let z = zoomMin; z <= zoomMax; z++) {
    for (let x = colonna(limiti.ovest, z); x <= colonna(limiti.est, z); x++) {
      for (let y = riga(limiti.nord, z); y <= riga(limiti.sud, z); y++) {
        urls.push(urlTile.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)));
      }
    }
  }
  return urls;
}

/** Scarica i pacchetti degli itinerari e li conserva per l'uso offline. */
export class GestoreContenuti {
  constructor(private readonly repository: IRepositoryDati) {}

  indice(): Promise<VoceIndice[]> {
    return scaricaJson('/contenuti/itinerari/indice.json');
  }

  /** Apre un itinerario: usa la copia locale se la rete manca o se la cache ne ha una più vecchia. */
  async apri(id: string): Promise<PacchettoItinerario | undefined> {
    const locale = await this.repository.getPacchetto(id);
    try {
      const ricevuto = await scaricaJson<PacchettoItinerario>(`/contenuti/itinerari/${encodeURIComponent(id)}.json`);
      if (locale && locale.versione >= ricevuto.versione) return locale;
      await this.repository.salvaPacchetto(ricevuto);
      return ricevuto;
    } catch {
      return locale;
    }
  }

  /** Dopo una sincronizzazione: se il server ha una versione più recente, la scarica (scenario S6). */
  async aggiorna(id: string, versione: number): Promise<PacchettoItinerario | undefined> {
    const locale = await this.repository.getPacchetto(id);
    if (locale && locale.versione >= versione) return undefined;
    const ricevuto = await scaricaJson<PacchettoItinerario>(`/contenuti/itinerari/${encodeURIComponent(id)}.json?v=${versione}`);
    await this.repository.salvaPacchetto(ricevuto);
    return ricevuto;
  }

  /** Mette in cache mappa e immagini tramite il Service Worker. Restituisce false se non è possibile. */
  async scaricaPerOffline(pacchetto: PacchettoItinerario, avanzamento: (percentuale: number) => void): Promise<boolean> {
    if (!(await this.serviceWorkerAttivo())) return false;
    void navigator.storage?.persist?.();
    const immagini = pacchetto.puntiDiInteresse.flatMap((p) => p.immagine ?? []);
    const urls = [`/contenuti/itinerari/${encodeURIComponent(pacchetto.id)}.json`, ...immagini, ...elencaTile(pacchetto.mappa)];
    let completati = 0;
    let falliti = 0;
    const coda = [...urls];
    await Promise.all(Array.from({ length: DOWNLOAD_PARALLELI }, async () => {
      for (let url = coda.shift(); url; url = coda.shift()) {
        const riuscito = await fetch(url).then((r) => r.ok, () => false);
        if (!riuscito) falliti++;
        avanzamento(Math.round((++completati / urls.length) * 100));
      }
    }));
    return falliti === 0;
  }

  private async serviceWorkerAttivo(): Promise<boolean> {
    if (!('serviceWorker' in navigator)) return false;
    if (navigator.serviceWorker.controller) return true;
    return new Promise((fine) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => fine(true), { once: true });
      setTimeout(() => fine(navigator.serviceWorker.controller !== null), 10_000);
    });
  }
}
