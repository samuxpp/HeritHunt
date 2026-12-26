import type { EventoDiGioco } from '@herithunt/regole';
import type { DatabaseRelazionale } from '../../condiviso/database.js';
import type { IRegistroEventi } from '../dominio/porte.js';

type RigaEvento = Omit<EventoDiGioco, 'orario'> & { orario: Date; idDomanda: string | null; idOpzione: string | null };

export class AdattatoreDatabaseEventi implements IRegistroEventi {
  constructor(private readonly db: DatabaseRelazionale) {}

  async salvaSeNuovo(evento: EventoDiGioco): Promise<boolean> {
    const righe = await this.db.eseguiQuery(
      `INSERT INTO registro_eventi (id, tipo, id_giocatore, id_squadra, id_itinerario, id_poi, id_domanda, id_opzione, orario)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO NOTHING RETURNING id`,
      [evento.id, evento.tipo, evento.idGiocatore, evento.idSquadra, evento.idItinerario, evento.idPoi,
        evento.tipo === 'RISPOSTA_DATA' ? evento.idDomanda : null,
        evento.tipo === 'RISPOSTA_DATA' ? evento.idOpzione : null, evento.orario],
    );
    return righe.length > 0;
  }

  async leggiEventiSquadra(idSquadra: string): Promise<EventoDiGioco[]> {
    const righe = await this.db.eseguiQuery<RigaEvento>(
      `SELECT id, tipo, id_giocatore AS "idGiocatore", id_squadra AS "idSquadra", id_itinerario AS "idItinerario",
              id_poi AS "idPoi", id_domanda AS "idDomanda", id_opzione AS "idOpzione", orario
       FROM registro_eventi WHERE id_squadra = $1 ORDER BY orario, id`,
      [idSquadra],
    );
    return righe.map((r) => ({ ...r, orario: r.orario.toISOString() }) as EventoDiGioco);
  }

  async squadreDellItinerario(idItinerario: string): Promise<string[]> {
    const righe = await this.db.eseguiQuery<{ id: string }>(
      'SELECT DISTINCT id_squadra AS id FROM registro_eventi WHERE id_itinerario = $1', [idItinerario],
    );
    return righe.map((r) => r.id);
  }
}
