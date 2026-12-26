import type {
  EventoDiGioco, EventoRifiutato, PacchettoItinerario, PuntoDiInteresse, SessioneGiocatore, VoceClassifica,
} from '@herithunt/regole';

export type StatoMissione = 'bloccata' | 'disponibile' | 'inCorso' | 'completata' | 'sincronizzata';

export interface Risposta {
  idItinerario: string;
  idPoi: string;
  idOpzione: string;
  corretta: boolean;
}

/** Missione salvata: contenuto del PoI più i progressi del giocatore. */
export interface DatiMissione {
  poi: PuntoDiInteresse;
  stato: StatoMissione;
  risposta?: Risposta;
  /** Situazione nell'outbox dell'evento di risposta; assente se già confermato o mai creato. */
  outbox?: 'in_attesa' | 'rifiutato';
}

/** Accesso ai dati locali in termini di dominio: nessun riferimento a transazioni, archivi o chiavi. */
export interface IRepositoryDati {
  // Contenuti
  salvaPacchetto(pacchetto: PacchettoItinerario): Promise<void>;
  getPacchetto(idItinerario: string): Promise<PacchettoItinerario | undefined>;
  getPuntiDiInteresse(idItinerario: string): Promise<PuntoDiInteresse[]>;
  missioniDellItinerario(idItinerario: string): Promise<DatiMissione[]>;

  // Gioco: risposta e arrivo aggiornano la missione e accodano l'evento in modo atomico (Transactional Outbox)
  salvaRisposta(risposta: Risposta, evento: EventoDiGioco): Promise<void>;
  /** Registra solo il primo arrivo: restituisce false se la missione era già sbloccata. */
  salvaArrivo(evento: EventoDiGioco): Promise<boolean>;
  salvaStatoMissione(idItinerario: string, idPoi: string, stato: StatoMissione): Promise<void>;

  // Outbox
  /** Eventi in attesa, in ordine di creazione. */
  getEventiOutbox(): Promise<EventoDiGioco[]>;
  segnaEventiSincronizzati(ids: string[]): Promise<void>;
  segnaEventiRifiutati(rifiutati: EventoRifiutato[]): Promise<void>;
  eliminaEventiConfermati(): Promise<void>;

  // Sessione e ultima classifica ricevuta
  getSessione(): Promise<SessioneGiocatore | undefined>;
  salvaSessione(sessione: SessioneGiocatore): Promise<void>;
  getClassifica(idItinerario: string): Promise<VoceClassifica[]>;
  salvaClassifica(idItinerario: string, classifica: VoceClassifica[]): Promise<void>;
  /** Cancella sessione, progressi e outbox; conserva i contenuti scaricati. */
  esciDallaSquadra(): Promise<void>;
}

export type StatoOutbox = 'in_attesa' | 'confermato' | 'rifiutato';

/** Unisce contenuti e progressi; condivisa dalle due implementazioni perché non diano risultati diversi. */
export function componiMissioni(
  punti: PuntoDiInteresse[],
  progressi: (idPoi: string) => { stato?: StatoMissione; risposta?: Risposta },
  outbox: { evento: EventoDiGioco; stato: StatoOutbox }[],
): DatiMissione[] {
  return punti
    .map((poi) => {
      const { stato = 'bloccata', risposta } = progressi(poi.id);
      const voce = outbox.find((v) => v.evento.tipo === 'RISPOSTA_DATA' && v.evento.idPoi === poi.id);
      return { poi, stato, risposta, outbox: voce && voce.stato !== 'confermato' ? voce.stato : undefined };
    })
    // Un PoI ritirato dal curatore resta visibile solo a chi l'aveva già raggiunto.
    .filter((m) => m.poi.attivo || m.stato !== 'bloccata')
    .sort((a, b) => a.poi.ordine - b.poi.ordine);
}
