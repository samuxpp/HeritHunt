import type { DatabaseRelazionale } from '../condiviso/database.js';

export type RuoloUtente = 'curatore' | 'amministratore';

export interface Utente {
  id: string;
  email: string;
  passwordHash: string;
  ruolo: RuoloUtente;
  attivo: boolean;
}

export interface IArchivioUtenti {
  trovaPerEmail(email: string): Promise<Utente | undefined>;
  trovaPerId(id: string): Promise<Utente | undefined>;
  elenca(): Promise<Utente[]>;
  /** Restituisce false se l'email è già registrata. */
  crea(utente: Utente): Promise<boolean>;
  impostaAttivo(id: string, attivo: boolean): Promise<void>;
}

export const ARCHIVIO_UTENTI = Symbol('IArchivioUtenti');

const COLONNE = 'id, email, password_hash AS "passwordHash", ruolo, attivo';

export class AdattatoreDatabaseUtenti implements IArchivioUtenti {
  constructor(private readonly db: DatabaseRelazionale) {}

  async trovaPerEmail(email: string) {
    return (await this.db.eseguiQuery<Utente>(`SELECT ${COLONNE} FROM utenti WHERE email = $1`, [email]))[0];
  }

  async trovaPerId(id: string) {
    return (await this.db.eseguiQuery<Utente>(`SELECT ${COLONNE} FROM utenti WHERE id = $1`, [id]))[0];
  }

  elenca() {
    return this.db.eseguiQuery<Utente>(`SELECT ${COLONNE} FROM utenti ORDER BY email`);
  }

  async crea(u: Utente) {
    const righe = await this.db.eseguiQuery(
      `INSERT INTO utenti (id, email, password_hash, ruolo, attivo) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING RETURNING id`,
      [u.id, u.email, u.passwordHash, u.ruolo, u.attivo],
    );
    return righe.length > 0;
  }

  async impostaAttivo(id: string, attivo: boolean) {
    await this.db.eseguiQuery('UPDATE utenti SET attivo = $2 WHERE id = $1', [id, attivo]);
  }
}
