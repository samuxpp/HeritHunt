/** Tipi del dominio condivisi da PWA, server e back-office. */

export interface Opzione {
  id: string;
  testo: string;
}

export interface Domanda {
  /** Unico nel punto di interesse. Non va riusato: gli eventi già registrati vi fanno riferimento. */
  id: string;
  testo: string;
  opzioni: Opzione[];
  /** Presente anche sul client: serve a mostrare il punteggio provvisorio offline. */
  idOpzioneCorretta: string;
  spiegazione: string;
  punti: number;
}

export interface Geofence {
  lat: number;
  lng: number;
  raggioMetri: number;
}

/** Modelli 3D disegnati dalla PWA (presentazione/mappa/monumenti-3d.ts). «generico» è quello per i luoghi nuovi. */
export const MODELLI_MONUMENTO = [
  'castello', 'arco', 'cattedrale', 'basilica', 'colonna', 'fortino', 'teatro-sul-mare', 'barche',
  'teatro', 'acquedotto', 'ateneo', 'generico',
] as const;
export type ModelloMonumento = (typeof MODELLI_MONUMENTO)[number];

/** Dove e come disegnare il monumento: la geofence indica invece dove deve trovarsi il giocatore. */
export interface Monumento {
  modello: ModelloMonumento;
  lat: number;
  lng: number;
  /** Gradi in senso orario a partire da nord verso cui guarda la facciata. */
  direzione: number;
}

/** Sigillo che la squadra ottiene completando la tappa. */
export interface Sigillo {
  nome: string;
  descrizione: string;
}

/** Un punto di interesse con la missione collegata (storia, domande e sigillo). */
export interface PuntoDiInteresse {
  id: string;
  ordine: number;
  nome: string;
  /** Testo breve, leggibile anche senza aver raggiunto il luogo. */
  descrizione: string;
  /** Narrazione, visibile solo dopo lo sblocco. */
  storia: string;
  immagine: string | null;
  geofence: Geofence;
  monumento: Monumento;
  domande: Domanda[];
  sigillo: Sigillo;
  /** I PoI non si cancellano mai: gli eventi già registrati vi fanno riferimento. */
  attivo: boolean;
}

export interface MappaItinerario {
  /** Modello di URL delle tile, con segnaposto {z}, {x} e {y}. */
  urlTile: string;
  zoomMin: number;
  zoomMax: number;
  limiti: { sud: number; ovest: number; nord: number; est: number };
}

/** Contenuto versionato e immutabile, distribuito come file statico. */
export interface PacchettoItinerario {
  id: string;
  versione: number;
  pubblicatoIl: string;
  titolo: string;
  descrizione: string;
  mappa: MappaItinerario;
  puntiDiInteresse: PuntoDiInteresse[];
}

export interface VoceIndice {
  id: string;
  titolo: string;
  descrizione: string;
  versione: number;
  tappe: number;
}

interface EventoBase {
  /** UUID generato sul client: è la chiave dell'Idempotent Receiver. */
  id: string;
  idGiocatore: string;
  idSquadra: string;
  idItinerario: string;
  idPoi: string;
  /** Orario del dispositivo, ISO 8601. */
  orario: string;
}

export interface EventoPoiRaggiunto extends EventoBase {
  tipo: 'POI_RAGGIUNTO';
}

export interface EventoRispostaData extends EventoBase {
  tipo: 'RISPOSTA_DATA';
  idDomanda: string;
  idOpzione: string;
}

/** Fatti accaduti sul campo. Non contengono mai punti né coordinate (RNF-09, RNF-10). */
export type EventoDiGioco = EventoPoiRaggiunto | EventoRispostaData;

export type IdBadge =
  | 'prima-tappa' | 'tappa-perfetta' | 'gioco-di-squadra' | 'meta-percorso' | 'itinerario-completo' | 'senza-errori';

export interface RisultatoSquadra {
  punti: number;
  /** Punti portati da ogni giocatore, per id. La somma è sempre uguale a `punti`. */
  contributi: Record<string, number>;
  badge: IdBadge[];
  poiRaggiunti: string[];
  /** Domande con una risposta corretta, nella forma prodotta da chiaveDomanda(). */
  domandeRisolte: string[];
  /** Tappe in cui la squadra ha risposto a tutte le domande. */
  poiCompletati: string[];
}

/** Il dettaglio di tappe e domande è presente solo per la propria squadra: per le altre gli elenchi sono vuoti. */
export interface VoceClassifica extends Omit<RisultatoSquadra, 'contributi'> {
  posizione: number;
  idSquadra: string;
  nomeSquadra: string;
}

/** Quanto ha portato un componente alla squadra. Lo vedono solo i compagni. */
export interface ContributoGiocatore {
  idGiocatore: string;
  /** null se il giocatore ha cancellato i propri dati. */
  nickname: string | null;
  punti: number;
}

export interface EventoRifiutato {
  id: string;
  motivo: string;
}

export interface RispostaSync {
  confermati: string[];
  rifiutati: EventoRifiutato[];
  classifica: VoceClassifica[];
  versioneContenuti: number;
}

export type Ruolo = 'giocatore' | 'curatore' | 'amministratore';

export interface SessioneGiocatore {
  token: string;
  idGiocatore: string;
  nickname: string;
  idSquadra: string;
  nomeSquadra: string;
  codiceInvito: string;
}
