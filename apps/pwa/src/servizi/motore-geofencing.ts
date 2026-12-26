import type { PuntoDiInteresse } from '@herithunt/regole';
import distance from '@turf/distance';
import type { IObservable } from '../logica/bus-eventi';
import type { IStrategiaLetturaGPS, LetturaPosizione } from './strategie-gps';

/** Oltre questa incertezza la lettura si mostra sulla mappa ma non vale come conferma. */
const ACCURATEZZA_MASSIMA_METRI = 50;

export interface Rilevazione {
  posizione: LetturaPosizione;
  /** Distanza dal PoI più vicino; Infinity se non ce ne sono. */
  distanzaMinima: number;
}

/** Trasforma le posizioni in eventi «PoI raggiunto». Il confronto avviene solo sul dispositivo (RNF-09). */
export class MotoreGeofencing {
  private punti: PuntoDiInteresse[] = [];
  private candidato?: string;
  private conferme = 0;
  private ultimoRaggiunto?: string;

  constructor(private readonly busEventi: IObservable, private strategia: IStrategiaLetturaGPS) {}

  setStrategia(strategia: IStrategiaLetturaGPS): void {
    this.strategia = strategia;
  }

  setPunti(punti: PuntoDiInteresse[]): void {
    this.punti = punti;
  }

  async rilevaPosizione(): Promise<Rilevazione> {
    const posizione = await this.strategia.leggiPosizione();
    const [vicino] = this.punti
      .map((poi) => ({
        poi,
        metri: distance([posizione.lng, posizione.lat], [poi.geofence.lng, poi.geofence.lat], { units: 'meters' }),
      }))
      .sort((a, b) => a.metri - b.metri);

    if (posizione.accuratezza <= ACCURATEZZA_MASSIMA_METRI) {
      const dentro = vicino && vicino.metri <= vicino.poi.geofence.raggioMetri ? vicino.poi.id : undefined;
      this.aggiornaConferme(dentro, posizione.confermeRichieste);
    }
    return { posizione, distanzaMinima: vicino?.metri ?? Infinity };
  }

  private aggiornaConferme(dentro: string | undefined, richieste: number): void {
    this.conferme = dentro && dentro === this.candidato ? this.conferme + 1 : 1;
    this.candidato = dentro;
    if (!dentro) {
      this.ultimoRaggiunto = undefined;
    } else if (this.conferme >= richieste && dentro !== this.ultimoRaggiunto) {
      this.ultimoRaggiunto = dentro;
      this.busEventi.publish({ tipo: 'POI_RAGGIUNTO', idPoi: dentro });
    }
  }
}
