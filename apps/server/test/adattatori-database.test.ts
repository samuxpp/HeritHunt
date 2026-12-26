import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import type { EventoDiGioco } from '@herithunt/regole';
import { beforeAll, describe, expect, it } from 'vitest';
import { applicaMigrazioni, type DatabaseRelazionale } from '../src/condiviso/database.js';
import { AdattatoreDatabaseContenuti } from '../src/contenuti/archivio-contenuti.js';
import { MAPPA_ROMA_CENTRO } from '../src/contenuti/servizio-contenuti.js';
import { PUNTI_DEMO } from '../src/dati-demo/itinerario-demo.js';
import { AdattatoreDatabaseSquadre } from '../src/squadre/archivio-squadre.js';
import { AdattatoreDatabaseClassifiche } from '../src/sync/adattatori/adattatore-database-classifiche.js';
import { AdattatoreDatabaseEventi } from '../src/sync/adattatori/adattatore-database-eventi.js';

/** PGlite è PostgreSQL compilato in WebAssembly: prova l'SQL vero senza avviare un server. */
class DatabasePGlite implements DatabaseRelazionale {
  private readonly pg = new PGlite();
  async eseguiQuery<Riga>(sql: string, parametri: unknown[] = []) {
    return (await this.pg.query<Riga>(sql, parametri)).rows;
  }
  async eseguiScript(sql: string) {
    await this.pg.exec(sql);
  }
}

describe('Adattatori PostgreSQL', () => {
  const db = new DatabasePGlite();
  const registro = new AdattatoreDatabaseEventi(db);
  const classifiche = new AdattatoreDatabaseClassifiche(db);
  const [idSquadra, idGiocatore] = [randomUUID(), randomUUID()];
  const evento: EventoDiGioco = {
    id: randomUUID(), tipo: 'RISPOSTA_DATA', idGiocatore, idSquadra, idItinerario: 'roma', idPoi: 'pantheon',
    idOpzione: 'B', orario: '2026-06-01T10:42:00.000Z',
  };

  beforeAll(async () => {
    await applicaMigrazioni(db);
    await applicaMigrazioni(db); // la seconda volta non deve fare nulla
    const contenuti = new AdattatoreDatabaseContenuti(db);
    await contenuti.creaItinerario({ id: 'roma', titolo: 'Roma', descrizione: '-', mappa: MAPPA_ROMA_CENTRO, versione: 0 });
    for (const p of PUNTI_DEMO) await contenuti.salvaPunto('roma', p);
    expect(await contenuti.puntiDellItinerario('roma')).toEqual(PUNTI_DEMO);
    const squadre = new AdattatoreDatabaseSquadre(db);
    await squadre.creaSquadra({ id: idSquadra, nome: 'Prova', codiceInvito: 'ABC234' });
    await squadre.aggiungiGiocatore(idGiocatore, idSquadra, 'anna');
  }, 60_000);

  it('salva un UUID una sola volta e rilegge lo stesso evento', async () => {
    expect(await registro.salvaSeNuovo(evento)).toBe(true);
    expect(await registro.salvaSeNuovo(evento)).toBe(false);
    expect(await registro.leggiEventiSquadra(idSquadra)).toEqual([evento]);
  });

  it('impedisce di modificare o cancellare il registro', async () => {
    await expect(db.eseguiQuery('DELETE FROM registro_eventi')).rejects.toThrow(/sola aggiunta/);
    await expect(db.eseguiQuery("UPDATE registro_eventi SET id_opzione = 'A'")).rejects.toThrow(/sola aggiunta/);
  });

  it('non sovrascrive la proiezione con un ricalcolo più vecchio', async () => {
    const dati = { badge: [], poiRisolti: ['pantheon'] };
    await classifiche.aggiornaProiezione(idSquadra, 'roma', { ...dati, punti: 60, eventiConsiderati: 2 });
    await classifiche.aggiornaProiezione(idSquadra, 'roma', { ...dati, punti: 10, eventiConsiderati: 1 });
    expect(await classifiche.getClassifica('roma')).toEqual([
      { ...dati, posizione: 1, idSquadra, nomeSquadra: 'Prova', punti: 60 },
    ]);
  });

  it('limita la classifica alle prime 50 posizioni, più la propria squadra', async () => {
    const squadre = new AdattatoreDatabaseSquadre(db);
    for (let i = 0; i < 51; i++) {
      const id = randomUUID();
      await squadre.creaSquadra({ id, nome: `Squadra ${i}`, codiceInvito: `C${String(i).padStart(5, '0')}` });
      await classifiche.aggiornaProiezione(id, 'roma', { badge: [], poiRisolti: [], punti: 100 + i, eventiConsiderati: 1 });
    }
    expect(await classifiche.getClassifica('roma')).toHaveLength(50);
    const conLaPropria = await classifiche.getClassifica('roma', idSquadra);
    expect(conLaPropria).toHaveLength(51);
    expect(conLaPropria.at(-1)).toMatchObject({ idSquadra, posizione: 52, punti: 60 });
  });
});
