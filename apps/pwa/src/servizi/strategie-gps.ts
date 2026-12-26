import type { MotivoErrorePosizione } from '../logica/bus-eventi';

export interface Posizione {
  lat: number;
  lng: number;
  /** Raggio di incertezza in metri dichiarato dal sensore. */
  accuratezza: number;
}

export interface LetturaPosizione extends Posizione {
  /** Letture consecutive nella geofence che questa politica richiede prima dello sblocco. */
  confermeRichieste: number;
}

export interface IStrategiaLetturaGPS {
  leggiPosizione(): Promise<LetturaPosizione>;
}

export class ErrorePosizione extends Error {
  constructor(readonly motivo: MotivoErrorePosizione) {
    super(`Posizione non leggibile: ${motivo}`);
  }
}

const attendi = (ms: number) => new Promise((fine) => setTimeout(fine, ms));

/** Attende quanto manca al prossimo campionamento; la prima lettura è immediata. */
class Campionatore {
  private ultima = -Infinity;
  async prossimo(intervalloMs: number) {
    await attendi(Math.max(0, this.ultima + intervalloMs - performance.now()));
    this.ultima = performance.now();
  }
}

function leggiGps(opzioni: PositionOptions): Promise<Posizione> {
  return new Promise((risolvi, rifiuta) => {
    if (!('geolocation' in navigator)) return rifiuta(new ErrorePosizione('non-disponibile'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => risolvi({ lat: coords.latitude, lng: coords.longitude, accuratezza: coords.accuracy }),
      ({ code }) => rifiuta(new ErrorePosizione(code === 1 ? 'negato' : code === 3 ? 'timeout' : 'non-disponibile')),
      opzioni,
    );
  });
}

/** Vicino a un PoI: letture precise e frequenti, sblocco solo dopo più conferme consecutive. */
export class StrategiaAvvicinamento implements IStrategiaLetturaGPS {
  private readonly campionatore = new Campionatore();

  constructor(private readonly confermeConsecutive = 3, private readonly intervalloMs = 1_000) {}

  async leggiPosizione(): Promise<LetturaPosizione> {
    await this.campionatore.prossimo(this.intervalloMs);
    const posizione = await leggiGps({ enableHighAccuracy: true, maximumAge: 0, timeout: 10_000 });
    return { ...posizione, confermeRichieste: this.confermeConsecutive };
  }
}

/** Tra una tappa e l'altra: letture rade, meno precise, riusando la posizione già in memoria. */
export class StrategiaEsplorazione implements IStrategiaLetturaGPS {
  private readonly campionatore = new Campionatore();

  constructor(private readonly intervalloCampionamentoMs = 15_000) {}

  async leggiPosizione(): Promise<LetturaPosizione> {
    await this.campionatore.prossimo(this.intervalloCampionamentoMs);
    const posizione = await leggiGps({ enableHighAccuracy: false, maximumAge: this.intervalloCampionamentoMs, timeout: 20_000 });
    return { ...posizione, confermeRichieste: 3 };
  }
}

/** Test e demo: riproduce in sequenza le posizioni di un file; alla fine resta sull'ultima. */
export class StrategiaSimulazione implements IStrategiaLetturaGPS {
  private readonly campionatore = new Campionatore();
  private letture?: [lat: number, lng: number, accuratezza: number][];
  private indice = 0;

  constructor(private readonly fileTracce: string, private readonly intervalloMs = 600) {}

  private async carica() {
    this.letture ??= ((await (await fetch(this.fileTracce)).json()) as { letture: [number, number, number][] }).letture;
    return this.letture;
  }

  /** Salta al punto del percorso più vicino al luogo indicato. */
  async vaiVicino(luogo: { lat: number; lng: number }): Promise<void> {
    const scala = Math.cos((luogo.lat * Math.PI) / 180);
    const distanze = (await this.carica()).map(([lat, lng]) => Math.hypot(lat - luogo.lat, (lng - luogo.lng) * scala));
    this.indice = distanze.indexOf(Math.min(...distanze));
  }

  async leggiPosizione(): Promise<LetturaPosizione> {
    const letture = await this.carica();
    await this.campionatore.prossimo(this.intervalloMs);
    const [lat, lng, accuratezza] = letture[Math.min(this.indice++, letture.length - 1)];
    return { lat, lng, accuratezza, confermeRichieste: 3 };
  }
}
