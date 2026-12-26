import type { DatabaseRelazionale } from '../condiviso/database.js';

export interface Squadra {
  id: string;
  nome: string;
  codiceInvito: string;
}

export interface IArchivioSquadre {
  /** Restituisce false se il codice di invito è già in uso. */
  creaSquadra(squadra: Squadra): Promise<boolean>;
  trovaPerCodice(codiceInvito: string): Promise<Squadra | undefined>;
  /** Restituisce false se il nickname è già usato nella squadra. */
  aggiungiGiocatore(id: string, idSquadra: string, nickname: string): Promise<boolean>;
  /** Cancella l'unico dato personale, il nickname: gli eventi restano, ma non sono più riconducibili a nessuno. */
  anonimizzaGiocatore(id: string): Promise<void>;
}

export const ARCHIVIO_SQUADRE = Symbol('IArchivioSquadre');

export class AdattatoreDatabaseSquadre implements IArchivioSquadre {
  constructor(private readonly db: DatabaseRelazionale) {}

  async creaSquadra(s: Squadra) {
    const righe = await this.db.eseguiQuery(
      'INSERT INTO squadre (id, nome, codice_invito) VALUES ($1, $2, $3) ON CONFLICT (codice_invito) DO NOTHING RETURNING id',
      [s.id, s.nome, s.codiceInvito],
    );
    return righe.length > 0;
  }

  async trovaPerCodice(codiceInvito: string) {
    return (await this.db.eseguiQuery<Squadra>(
      'SELECT id, nome, codice_invito AS "codiceInvito" FROM squadre WHERE codice_invito = $1', [codiceInvito],
    ))[0];
  }

  async aggiungiGiocatore(id: string, idSquadra: string, nickname: string) {
    const righe = await this.db.eseguiQuery(
      `INSERT INTO giocatori (id, id_squadra, nickname) VALUES ($1, $2, $3)
       ON CONFLICT (id_squadra, nickname) DO NOTHING RETURNING id`,
      [id, idSquadra, nickname],
    );
    return righe.length > 0;
  }

  async anonimizzaGiocatore(id: string) {
    await this.db.eseguiQuery("UPDATE giocatori SET nickname = 'rimosso-' || id WHERE id = $1", [id]);
  }
}
