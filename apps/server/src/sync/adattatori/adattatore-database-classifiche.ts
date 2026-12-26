import type { VoceClassifica } from '@herithunt/regole';
import type { DatabaseRelazionale } from '../../condiviso/database.js';
import { type AggiornamentoProiezione, type IArchivioClassifiche, POSIZIONI_IN_CLASSIFICA } from '../dominio/porte.js';

export class AdattatoreDatabaseClassifiche implements IArchivioClassifiche {
  constructor(private readonly db: DatabaseRelazionale) {}

  async aggiornaProiezione(idSquadra: string, idItinerario: string, dati: AggiornamentoProiezione): Promise<void> {
    await this.db.eseguiQuery(
      `INSERT INTO proiezione_classifiche AS p
         (id_squadra, id_itinerario, punti, badge, poi_risolti, eventi_considerati)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id_squadra, id_itinerario) DO UPDATE SET
         punti = EXCLUDED.punti, badge = EXCLUDED.badge, poi_risolti = EXCLUDED.poi_risolti,
         eventi_considerati = EXCLUDED.eventi_considerati, aggiornata_il = now()
       WHERE EXCLUDED.eventi_considerati >= p.eventi_considerati`,
      [idSquadra, idItinerario, dati.punti, dati.badge, dati.poiRisolti, dati.eventiConsiderati],
    );
  }

  getClassifica(idItinerario: string, idSquadra?: string): Promise<VoceClassifica[]> {
    return this.db.eseguiQuery<VoceClassifica>(
      `SELECT c.posizione, s.id AS "idSquadra", s.nome AS "nomeSquadra", c.punti, c.badge, c.poi_risolti AS "poiRisolti"
       FROM (
         SELECT *, (RANK() OVER (ORDER BY punti DESC))::int AS posizione, ROW_NUMBER() OVER (ORDER BY punti DESC, id_squadra) AS riga
         FROM proiezione_classifiche WHERE id_itinerario = $1
       ) c JOIN squadre s ON s.id = c.id_squadra
       WHERE c.riga <= $2 OR c.id_squadra = $3 ORDER BY c.posizione, s.nome`,
      [idItinerario, POSIZIONI_IN_CLASSIFICA, idSquadra ?? null],
    );
  }
}
