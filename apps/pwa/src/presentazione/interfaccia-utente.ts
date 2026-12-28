import type { ContributoGiocatore, PacchettoItinerario, SessioneGiocatore, VoceClassifica } from '@herithunt/regole';
import type { EventoBus, IObservable, IObserver, MotivoErrorePosizione, StatoSync } from '../logica/bus-eventi';
import type { LogicaDiGioco } from '../logica/logica-di-gioco';
import { componiPremi, type Premio, premiNuovi } from '../logica/premi';
import type { DatiMissione, IRepositoryDati } from '../persistenza/repository-dati';
import type { Posizione } from '../servizi/strategie-gps';

/** Giro simulato: percorre le tappe senza muoversi, per provare il gioco o mostrarlo. */
export type StatoGiro = 'spento' | 'attivo' | 'pausa';

export interface StatoInterfaccia {
  pronto: boolean;
  sessione?: SessioneGiocatore;
  pacchetto?: PacchettoItinerario;
  missioni: DatiMissione[];
  punti: number;
  inAttesa: number;
  classifica: VoceClassifica[];
  /** Punti portati da ogni componente della squadra. */
  contributi: ContributoGiocatore[];
  premi: Premio[];
  /** Premi appena ottenuti, da annunciare. */
  nuoviPremi: Premio[];
  giro: StatoGiro;
  posizione?: Posizione;
  errorePosizione?: MotivoErrorePosizione;
  statoSync: StatoSync;
  /** Percentuale di download della mappa; 'pronta' quando si può giocare offline. */
  mappaOffline: number | 'pronta' | 'non-disponibile';
  /** PoI appena raggiunto, da annunciare al giocatore. */
  arrivo?: string;
  /** PoI inquadrato sulla mappa e descritto nella scheda: scelto dal giocatore o appena raggiunto. */
  obiettivo?: string;
}

/** Osservatore che traduce gli eventi del bus nello stato mostrato da React. */
export class InterfacciaUtente implements IObserver {
  private stato: StatoInterfaccia = {
    pronto: false, missioni: [], punti: 0, inAttesa: 0, classifica: [], contributi: [], premi: [], nuoviPremi: [],
    giro: 'spento', statoSync: 'inattivo', mappaOffline: 0,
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
      case 'POI_RAGGIUNTO': {
        // Secondo l'ordine degli osservatori la missione può risultare già sbloccata: si annuncia finché non è iniziata.
        const missione = this.stato.missioni.find((m) => m.poi.id === evento.idPoi);
        if (missione?.stato !== 'bloccata' && missione?.stato !== 'disponibile') return;
        navigator.vibrate?.(200);
        return this.imposta({ arrivo: evento.idPoi, obiettivo: evento.idPoi });
      }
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
    const classifica = await this.repository.getClassifica(pacchetto.id);
    const visti = await this.repository.getPremiVisti(pacchetto.id);
    const squadra = classifica.find((v) => v.idSquadra === this.stato.sessione?.idSquadra);
    const premi = componiPremi(this.stato.missioni, punti, squadra);
    this.imposta({ punti, inAttesa, classifica, premi, nuoviPremi: premiNuovi(premi, visti) });
  }

  async segnaPremiVisti(): Promise<void> {
    const { pacchetto, premi } = this.stato;
    this.imposta({ nuoviPremi: [] });
    if (pacchetto) await this.repository.salvaPremiVisti(pacchetto.id, premi.filter((p) => p.ottenuto).map((p) => p.id));
  }
}
