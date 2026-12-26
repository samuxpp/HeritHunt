import type { IObservable } from '../logica/bus-eventi';
import type { MotoreGeofencing } from './motore-geofencing';
import { ErrorePosizione, type IStrategiaLetturaGPS } from './strategie-gps';

// Due soglie diverse evitano di cambiare strategia di continuo sul confine.
const SOGLIA_AVVICINAMENTO_METRI = 100;
const SOGLIA_ESPLORAZIONE_METRI = 130;

/**
 * Decide quando leggere la posizione e con quale strategia: la scelta è esterna sia al motore sia alle strategie.
 * Legge solo tra avvia() e ferma(), con la pagina in primo piano (RNF-05).
 */
export class ServizioPosizione {
  private attivo = false;
  private giro = 0;
  private simulazione?: IStrategiaLetturaGPS;

  constructor(
    private readonly motore: MotoreGeofencing,
    private readonly bus: IObservable,
    private readonly esplorazione: IStrategiaLetturaGPS,
    private readonly avvicinamento: IStrategiaLetturaGPS,
  ) {
    document.addEventListener('visibilitychange', () => this.riavvia());
  }

  /** Con una simulazione attiva la distanza non cambia più la strategia. */
  usaSimulazione(strategia: IStrategiaLetturaGPS): void {
    this.simulazione = strategia;
    this.motore.setStrategia(strategia);
  }

  usaGps(): void {
    this.simulazione = undefined;
    this.motore.setStrategia(this.esplorazione);
  }

  avvia(): void {
    this.attivo = true;
    this.riavvia();
  }

  ferma(): void {
    this.attivo = false;
    this.giro++;
  }

  private riavvia(): void {
    const giro = ++this.giro;
    if (this.attivo && !document.hidden) void this.ciclo(giro);
  }

  private async ciclo(giro: number): Promise<void> {
    while (giro === this.giro) {
      try {
        const { posizione, distanzaMinima } = await this.motore.rilevaPosizione();
        if (giro !== this.giro) return;
        this.bus.publish({ tipo: 'POSIZIONE_RILEVATA', posizione });
        this.scegliStrategia(distanzaMinima);
      } catch (errore) {
        if (giro !== this.giro) return;
        const motivo = errore instanceof ErrorePosizione ? errore.motivo : 'non-disponibile';
        this.bus.publish({ tipo: 'POSIZIONE_NON_DISPONIBILE', motivo });
        if (motivo === 'negato') return this.ferma();
        await new Promise((fine) => setTimeout(fine, 3_000));
      }
    }
  }

  private scegliStrategia(distanzaMinima: number): void {
    if (this.simulazione) return;
    if (distanzaMinima <= SOGLIA_AVVICINAMENTO_METRI) this.motore.setStrategia(this.avvicinamento);
    else if (distanzaMinima > SOGLIA_ESPLORAZIONE_METRI) this.motore.setStrategia(this.esplorazione);
  }
}
