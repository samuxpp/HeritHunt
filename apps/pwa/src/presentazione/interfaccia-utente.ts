import type { PacchettoItinerario, SessioneGiocatore, VoceClassifica } from '@herithunt/regole';
import type { EventoBus, IObservable, IObserver, MotivoErrorePosizione, StatoSync } from '../logica/bus-eventi';
import type { LogicaDiGioco } from '../logica/logica-di-gioco';
import type { DatiMissione, IRepositoryDati } from '../persistenza/repository-dati';
import type { Posizione } from '../servizi/strategie-gps';

export interface StatoInterfaccia {
  pronto: boolean;
  sessione?: SessioneGiocatore;
  pacchetto?: PacchettoItinerario;
  missioni: DatiMissione[];
  punti: number;
  inAttesa: number;
  classifica: VoceClassifica[];
  posizione?: Posizione;
  errorePosizione?: MotivoErrorePosizione;
  statoSync: StatoSync;
  /** Percentuale di download della mappa; 'pronta' quando si può giocare offline. */
  mappaOffline: number | 'pronta' | 'non-disponibile';
  /** PoI appena raggiunto, da annunciare al giocatore. */
  arrivo?: string;
}

/** Osservatore che traduce gli eventi del bus nello stato mostrato da React. */
export class InterfacciaUtente implements IObserver {
  private stato: StatoInterfaccia = {
    pronto: false, missioni: [], punti: 0, inAttesa: 0, classifica: [], statoSync: 'inattivo', mappaOffline: 0,
  };
  private readonly ascoltatori = new Set<() => void>();

  constructor(private readonly logica: LogicaDiGioco, private readonly repository: IRepositoryDati, bus: IObservable) {
    bus.addObserver(this);
  }

  // Contratto di useSyncExternalStore
  leggi = () => this.stato;
  iscrivi = (ascoltatore: () => void) => {
    this.ascoltatori.add(ascoltatore);
    return () => this.ascoltatori.delete(ascoltatore);
  };

  imposta(modifiche: Partial<StatoInterfaccia>): void {
    this.stato = { ...this.stato, ...modifiche };
    for (const ascoltatore of this.ascoltatori) ascoltatore();
  }

  async notify(evento: EventoBus): Promise<void> {
    switch (evento.tipo) {
      case 'POI_RAGGIUNTO':
        if (this.stato.missioni.find((m) => m.poi.id === evento.idPoi)?.stato !== 'bloccata') return;
        navigator.vibrate?.(200);
        return this.imposta({ arrivo: evento.idPoi });
      case 'POSIZIONE_RILEVATA':
        return this.imposta({ posizione: evento.posizione, errorePosizione: undefined });
      case 'POSIZIONE_NON_DISPONIBILE':
        return this.imposta({ errorePosizione: evento.motivo });
      case 'STATO_SYNC':
        return this.imposta({ statoSync: evento.stato });
      case 'MISSIONI_AGGIORNATE':
        this.imposta({ missioni: this.logica.elencoMissioni().map(({ missione, ...resto }) => ({ ...resto, stato: missione.stato })) });
        return this.aggiornaPunteggio();
      case 'EVENTO_ACCODATO':
      case 'DATI_SERVER_RICEVUTI':
        return this.aggiornaPunteggio();
    }
  }

  async aggiornaPunteggio(): Promise<void> {
    const { pacchetto } = this.stato;
    if (!pacchetto) return;
    const { punti, inAttesa } = await this.logica.punteggioProvvisorio();
    this.imposta({ punti, inAttesa, classifica: await this.repository.getClassifica(pacchetto.id) });
  }
}
