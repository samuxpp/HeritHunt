import type { MappaItinerario, PacchettoItinerario, PuntoDiInteresse, VoceIndice } from '@herithunt/regole';
import type { DatabaseRelazionale } from '../condiviso/database.js';

/** Bozza modificabile dal back-office; i giocatori vedono solo i pacchetti pubblicati. */
export interface Itinerario {
  id: string;
  titolo: string;
  descrizione: string;
  mappa: MappaItinerario;
  /** Ultima versione pubblicata, 0 se mai pubblicato. */
  versione: number;
}

export interface IArchivioContenuti {
  elencaItinerari(): Promise<Itinerario[]>;
  trovaItinerario(id: string): Promise<Itinerario | undefined>;
  creaItinerario(itinerario: Itinerario): Promise<boolean>;
  puntiDellItinerario(idItinerario: string): Promise<PuntoDiInteresse[]>;
  salvaPunto(idItinerario: string, punto: PuntoDiInteresse): Promise<void>;
  /** Riserva il numero della prossima versione. */
  incrementaVersione(idItinerario: string): Promise<number>;
  salvaPacchetto(pacchetto: PacchettoItinerario): Promise<void>;
  ultimoPacchetto(idItinerario: string): Promise<PacchettoItinerario | undefined>;
  indicePubblicati(): Promise<VoceIndice[]>;
}

export const ARCHIVIO_CONTENUTI = Symbol('IArchivioContenuti');

interface RigaPunto extends Omit<PuntoDiInteresse, 'geofence'> {
  lat: number;
  lng: number;
  raggioMetri: number;
}

export class AdattatoreDatabaseContenuti implements IArchivioContenuti {
  constructor(private readonly db: DatabaseRelazionale) {}

  elencaItinerari() {
    return this.db.eseguiQuery<Itinerario>('SELECT id, titolo, descrizione, mappa, versione FROM itinerari ORDER BY titolo');
  }

  async trovaItinerario(id: string) {
    return (await this.db.eseguiQuery<Itinerario>(
      'SELECT id, titolo, descrizione, mappa, versione FROM itinerari WHERE id = $1', [id],
    ))[0];
  }

  async creaItinerario(i: Itinerario) {
    const righe = await this.db.eseguiQuery(
      `INSERT INTO itinerari (id, titolo, descrizione, mappa) VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING RETURNING id`,
      [i.id, i.titolo, i.descrizione, JSON.stringify(i.mappa)],
    );
    return righe.length > 0;
  }

  async puntiDellItinerario(idItinerario: string) {
    const righe = await this.db.eseguiQuery<RigaPunto>(
      `SELECT id, ordine, nome, descrizione, storia, immagine, lat, lng, raggio_metri AS "raggioMetri", quiz, attivo
       FROM punti_di_interesse WHERE id_itinerario = $1 ORDER BY ordine, id`,
      [idItinerario],
    );
    return righe.map(({ lat, lng, raggioMetri, ...resto }) => ({ ...resto, geofence: { lat, lng, raggioMetri } }));
  }

  async salvaPunto(idItinerario: string, p: PuntoDiInteresse) {
    await this.db.eseguiQuery(
      `INSERT INTO punti_di_interesse
         (id, id_itinerario, ordine, nome, descrizione, storia, immagine, lat, lng, raggio_metri, quiz, attivo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
         ordine = EXCLUDED.ordine, nome = EXCLUDED.nome, descrizione = EXCLUDED.descrizione, storia = EXCLUDED.storia,
         immagine = EXCLUDED.immagine, lat = EXCLUDED.lat, lng = EXCLUDED.lng, raggio_metri = EXCLUDED.raggio_metri,
         quiz = EXCLUDED.quiz, attivo = EXCLUDED.attivo`,
      [p.id, idItinerario, p.ordine, p.nome, p.descrizione, p.storia, p.immagine,
        p.geofence.lat, p.geofence.lng, p.geofence.raggioMetri, JSON.stringify(p.quiz), p.attivo],
    );
  }

  async incrementaVersione(idItinerario: string) {
    const [riga] = await this.db.eseguiQuery<{ versione: number }>(
      'UPDATE itinerari SET versione = versione + 1 WHERE id = $1 RETURNING versione', [idItinerario],
    );
    return riga.versione;
  }

  async salvaPacchetto(p: PacchettoItinerario) {
    await this.db.eseguiQuery(
      'INSERT INTO pacchetti (id_itinerario, versione, contenuto, pubblicato_il) VALUES ($1, $2, $3, $4)',
      [p.id, p.versione, JSON.stringify(p), p.pubblicatoIl],
    );
  }

  async ultimoPacchetto(idItinerario: string) {
    const [riga] = await this.db.eseguiQuery<{ contenuto: PacchettoItinerario }>(
      'SELECT contenuto FROM pacchetti WHERE id_itinerario = $1 ORDER BY versione DESC LIMIT 1', [idItinerario],
    );
    return riga?.contenuto;
  }

  async indicePubblicati() {
    const righe = await this.db.eseguiQuery<{ contenuto: PacchettoItinerario }>(
      'SELECT DISTINCT ON (id_itinerario) contenuto FROM pacchetti ORDER BY id_itinerario, versione DESC',
    );
    return righe.map(({ contenuto: { id, titolo, descrizione, versione, puntiDiInteresse } }) => ({
      id, titolo, descrizione, versione, tappe: puntiDiInteresse.filter((p) => p.attivo).length,
    }));
  }
}
