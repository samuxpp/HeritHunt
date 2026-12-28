import type { IRepositoryDati } from '../persistenza/repository-dati';
import type { EventoBus, IObservable, IObserver } from './bus-eventi';
import { nuovoId } from './nuovo-id';

/** Trasforma l'arrivo in un PoI in un evento di gioco e lo mette nell'outbox. */
export class CodaEventi implements IObserver {
  constructor(
    private readonly repository: IRepositoryDati,
    private readonly bus: IObservable,
    private readonly idItinerario: () => string,
  ) {
    bus.addObserver(this);
  }

  async notify(evento: EventoBus): Promise<void> {
    if (evento.tipo !== 'POI_RAGGIUNTO') return;
    const orario = new Date().toISOString();
    const sessione = await this.repository.getSessione();
    if (!sessione) return;
    const nuovo = await this.repository.salvaArrivo({
      id: nuovoId(), tipo: 'POI_RAGGIUNTO', idGiocatore: sessione.idGiocatore, idSquadra: sessione.idSquadra,
      idItinerario: this.idItinerario(), idPoi: evento.idPoi, orario,
    });
    if (nuovo) this.bus.publish({ tipo: 'EVENTO_ACCODATO' });
  }
}
