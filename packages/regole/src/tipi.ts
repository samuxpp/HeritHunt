/** Tipi del dominio condivisi da PWA, server e back-office. */

export interface Opzione {
  id: string;
  testo: string;
}

export interface Quiz {
  domanda: string;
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

/** Un punto di interesse con la missione collegata (storia + quiz). */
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
  quiz: Quiz;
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
  idOpzione: string;
}

/** Fatti accaduti sul campo. Non contengono mai punti né coordinate (RNF-09, RNF-10). */
export type EventoDiGioco = EventoPoiRaggiunto | EventoRispostaData;

export type IdBadge = 'prima-tappa' | 'gioco-di-squadra' | 'itinerario-completo' | 'senza-errori';

export interface RisultatoSquadra {
  punti: number;
  badge: IdBadge[];
  /** PoI a cui la squadra ha risposto correttamente. */
  poiRisolti: string[];
}

export interface VoceClassifica extends RisultatoSquadra {
  posizione: number;
  idSquadra: string;
  nomeSquadra: string;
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
