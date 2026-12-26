import type { EventoDiGioco } from '@herithunt/regole';
import type { Posizione } from '../servizi/strategie-gps';

export type MotivoErrorePosizione = 'negato' | 'non-disponibile' | 'timeout';
export type StatoSync = 'inattivo' | 'in-corso' | 'in-attesa' | 'sessione-scaduta';

/** Eventi interni al client. Non vanno confusi con EventoDiGioco, che è ciò che si invia al server. */
export type EventoBus =
  | { tipo: 'POI_RAGGIUNTO'; idPoi: string }
  | { tipo: 'POSIZIONE_RILEVATA'; posizione: Posizione }
  | { tipo: 'POSIZIONE_NON_DISPONIBILE'; motivo: MotivoErrorePosizione }
  | { tipo: 'MISSIONI_AGGIORNATE' }
  | { tipo: 'EVENTO_ACCODATO' }
  | { tipo: 'ESITO_SYNC'; confermati: EventoDiGioco[]; rifiutati: EventoDiGioco[] }
  | { tipo: 'DATI_SERVER_RICEVUTI'; idItinerario: string; versioneContenuti: number }
  | { tipo: 'STATO_SYNC'; stato: StatoSync };

export interface IObserver {
  notify(evento: EventoBus): void | Promise<void>;
}

export interface IObservable {
  addObserver(observer: IObserver): void;
  removeObserver(observer: IObserver): void;
  publish(evento: EventoBus): void;
}

/** Observer in forma publish-subscribe: chi pubblica e chi riceve conoscono solo il bus. */
export class BusEventi implements IObservable {
  private observers: IObserver[] = [];

  addObserver(observer: IObserver): void {
    if (!this.observers.includes(observer)) this.observers = [...this.observers, observer];
  }

  removeObserver(observer: IObserver): void {
    this.observers = this.observers.filter((o) => o !== observer);
  }

  publish(evento: EventoBus): void {
    this.notifyAll(evento);
  }

  /** L'errore di un osservatore, anche asincrono, non impedisce agli altri di ricevere l'evento. */
  protected notifyAll(evento: EventoBus): void {
    for (const observer of this.observers) {
      (async () => observer.notify(evento))().catch((errore: unknown) => {
        console.error('Errore in un osservatore', evento.tipo, errore);
      });
    }
  }
}
