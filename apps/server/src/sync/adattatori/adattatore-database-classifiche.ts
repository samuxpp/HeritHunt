import type { ContributoGiocatore, VoceClassifica } from '@herithunt/regole';
import type { DatabaseRelazionale } from '../../condiviso/database.js';
import { type AggiornamentoProiezione, type IArchivioClassifiche, POSIZIONI_IN_CLASSIFICA } from '../dominio/porte.js';

export class AdattatoreDatabaseClassifiche implements IArchivioClassifiche {
  constructor(private readonly db: DatabaseRelazionale) {}

  async aggiornaProiezione(idSquadra: string, idItinerario: string, dati: AggiornamentoProiezione): Promise<void> {
    await this.db.eseguiQuery(
      `INSERT INTO proiezione_classifiche AS p
         (id_squadra, id_itinerario, punti, badge, poi_raggiunti, domande_risolte, poi_completati, eventi_considerati, contributi)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id_squadra, id_itinerario) DO UPDATE SET
         punti = EXCLUDED.punti, badge = EXCLUDED.badge, poi_raggiunti = EXCLUDED.poi_raggiunti,
         domande_risolte = EXCLUDED.domande_risolte, poi_completati = EXCLUDED.poi_completati,
         eventi_considerati = EXCLUDED.eventi_considerati, contributi = EXCLUDED.contributi, aggiornata_il = now()
       WHERE EXCLUDED.eventi_considerati >= p.eventi_considerati`,
      [idSquadra, idItinerario, dati.punti, dati.badge, dati.poiRaggiunti, dati.domandeRisolte, dati.poiCompletati,
        dati.eventiConsiderati, dati.contributi],
    );
  }

  getClassifica(idItinerario: string, idSquadra?: string): Promise<VoceClassifica[]> {
    return this.db.eseguiQuery<VoceClassifica>(
      `SELECT c.posizione, s.id AS "idSquadra", s.nome AS "nomeSquadra", c.punti, c.badge,
              CASE WHEN s.id = $3 THEN c.poi_raggiunti ELSE '{}' END AS "poiRaggiunti",
              CASE WHEN s.id = $3 THEN c.domande_risolte ELSE '{}' END AS "domandeRisolte",
              CASE WHEN s.id = $3 THEN c.poi_completati ELSE '{}' END AS "poiCompletati"
       FROM (
         SELECT *, (RANK() OVER (ORDER BY punti DESC))::int AS posizione, ROW_NUMBER() OVER (ORDER BY punti DESC, id_squadra) AS riga
         FROM proiezione_classifiche WHERE id_itinerario = $1
       ) c JOIN squadre s ON s.id = c.id_squadra
       WHERE c.riga <= $2 OR c.id_squadra = $3 ORDER BY c.posizione, s.nome`,
      [idItinerario, POSIZIONI_IN_CLASSIFICA, idSquadra ?? null],
    );
  }

  /** Chi ha cancellato il nickname resta, senza nome, solo se ha portato punti: così la somma torna. */
  getContributi(idItinerario: string, idSquadra: string): Promise<ContributoGiocatore[]> {
    return this.db.eseguiQuery<ContributoGiocatore>(
      `SELECT * FROM (
         SELECT g.id AS "idGiocatore", NULLIF(g.nickname, 'rimosso-' || g.id) AS nickname,
                COALESCE((p.contributi ->> g.id::text)::int, 0) AS punti
         FROM giocatori g LEFT JOIN proiezione_classifiche p ON p.id_squadra = g.id_squadra AND p.id_itinerario = $1
         WHERE g.id_squadra = $2
       ) c WHERE nickname IS NOT NULL OR punti > 0 ORDER BY punti DESC, nickname`,
      [idItinerario, idSquadra],
    );
  }
}
