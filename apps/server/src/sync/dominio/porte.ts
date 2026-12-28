import type {
  ContributoGiocatore, EventoDiGioco, EventoRifiutato, PuntoDiInteresse, RisultatoSquadra, VoceClassifica,
} from '@herithunt/regole';

export interface IdentitaGiocatore {
  idGiocatore: string;
  idSquadra: string;
}

export interface EsitoSync {
  confermati: string[];
  rifiutati: EventoRifiutato[];
}

/** Porta in ingresso: ciò che il nucleo offre all'esterno. */
export interface IPortaSync {
  sincronizzaEventi(giocatore: IdentitaGiocatore, eventi: EventoDiGioco[]): Promise<EsitoSync>;
  ricalcolaItinerario(idItinerario: string): Promise<void>;
}

/** Porta in uscita verso il registro di sola aggiunta (lato scrittura). */
export interface IRegistroEventi {
  /** Restituisce false se l'UUID era già presente. */
  salvaSeNuovo(evento: EventoDiGioco): Promise<boolean>;
  leggiEventiSquadra(idSquadra: string): Promise<EventoDiGioco[]>;
  squadreDellItinerario(idItinerario: string): Promise<string[]>;
}

export interface AggiornamentoProiezione extends RisultatoSquadra {
  /** Lunghezza dello storico usato per il calcolo: un ricalcolo più vecchio non sovrascrive uno più recente. */
  eventiConsiderati: number;
}

export const POSIZIONI_IN_CLASSIFICA = 50;

/** Porta in uscita verso la proiezione (lato lettura). */
export interface IArchivioClassifiche {
  aggiornaProiezione(idSquadra: string, idItinerario: string, dati: AggiornamentoProiezione): Promise<void>;
  /** Prime posizioni più la squadra indicata: la risposta non cresce con il numero di squadre. */
  getClassifica(idItinerario: string, idSquadra?: string): Promise<VoceClassifica[]>;
  /** Un elemento per ogni componente della squadra, anche se non ha ancora portato punti. */
  getContributi(idItinerario: string, idSquadra: string): Promise<ContributoGiocatore[]>;
}

/** Porta in uscita verso il modulo Contenuti: le regole hanno bisogno delle soluzioni dei quiz. */
export interface ICatalogoContenuti {
  /** PoI dell'ultima versione pubblicata; undefined se l'itinerario non esiste. */
  puntiDiInteresse(idItinerario: string): Promise<PuntoDiInteresse[] | undefined>;
}

export const PORTA_SYNC = Symbol('IPortaSync');
export const ARCHIVIO_CLASSIFICHE = Symbol('IArchivioClassifiche');
