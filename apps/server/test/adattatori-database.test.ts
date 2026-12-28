import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { type EventoDiGioco, RegoleDiGioco } from '@herithunt/regole';
import { beforeAll, describe, expect, it } from 'vitest';
import { applicaMigrazioni, type DatabaseRelazionale } from '../src/condiviso/database.js';
import { AdattatoreDatabaseContenuti } from '../src/contenuti/archivio-contenuti.js';
import { MAPPA_BARI } from '../src/contenuti/servizio-contenuti.js';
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
    id: randomUUID(), tipo: 'RISPOSTA_DATA', idGiocatore, idSquadra, idItinerario: 'bari', idPoi: 'castello-svevo',
    idDomanda: 'd1', idOpzione: 'B', orario: '2026-06-01T10:42:00.000Z',
  };

  beforeAll(async () => {
    await applicaMigrazioni(db);
    await applicaMigrazioni(db); // la seconda volta non deve fare nulla
    const contenuti = new AdattatoreDatabaseContenuti(db);
    await contenuti.creaItinerario({ id: 'bari', titolo: 'Bari', descrizione: '-', mappa: MAPPA_BARI, versione: 0 });
    for (const p of PUNTI_DEMO) await contenuti.salvaPunto('bari', p);
    expect(await contenuti.puntiDellItinerario('bari')).toEqual(PUNTI_DEMO);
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
    const dati = {
      badge: [], poiRaggiunti: ['castello-svevo'], domandeRisolte: ['castello-svevo/d1'], poiCompletati: [],
    };
    await classifiche.aggiornaProiezione(idSquadra, 'bari', { ...dati, punti: 60, contributi: { [idGiocatore]: 60 }, eventiConsiderati: 2 });
    await classifiche.aggiornaProiezione(idSquadra, 'bari', { ...dati, punti: 10, contributi: { [idGiocatore]: 10 }, eventiConsiderati: 1 });
    expect(await classifiche.getClassifica('bari', idSquadra)).toEqual([
      { ...dati, posizione: 1, idSquadra, nomeSquadra: 'Prova', punti: 60 },
    ]);
  });

  it('elenca i contributi di tutti i compagni; chi ha cancellato i dati resta senza nome solo se ha portato punti', async () => {
    const squadre = new AdattatoreDatabaseSquadre(db);
    const [squadra, anna, bruno, carla, dario] = Array.from({ length: 5 }, () => randomUUID());
    await squadre.creaSquadra({ id: squadra, nome: 'Contributi', codiceInvito: 'CNT234' });
    for (const [id, nickname] of [[anna, 'anna'], [bruno, 'bruno'], [carla, 'carla'], [dario, 'dario']]) {
      await squadre.aggiungiGiocatore(id, squadra, nickname);
    }
    expect((await classifiche.getContributi('bari', squadra)).map((c) => c.punti)).toEqual([0, 0, 0, 0]);

    await classifiche.aggiornaProiezione(squadra, 'bari', {
      punti: 60, contributi: { [anna]: 25, [bruno]: 35 }, badge: [], poiRaggiunti: [], domandeRisolte: [], poiCompletati: [], eventiConsiderati: 3,
    });
    await squadre.anonimizzaGiocatore(bruno);
    await squadre.anonimizzaGiocatore(dario);
    expect(await classifiche.getContributi('bari', squadra)).toEqual([
      { idGiocatore: bruno, nickname: null, punti: 35 },
      { idGiocatore: anna, nickname: 'anna', punti: 25 },
      { idGiocatore: carla, nickname: 'carla', punti: 0 },
    ]);
  });

  it('limita la classifica alle prime 50 posizioni, più la propria squadra', async () => {
    const squadre = new AdattatoreDatabaseSquadre(db);
    for (let i = 0; i < 51; i++) {
      const id = randomUUID();
      await squadre.creaSquadra({ id, nome: `Squadra ${i}`, codiceInvito: `C${String(i).padStart(5, '0')}` });
      await classifiche.aggiornaProiezione(id, 'bari', {
        punti: 100 + i, contributi: {}, badge: [], poiRaggiunti: ['castello-svevo'], domandeRisolte: [], poiCompletati: [], eventiConsiderati: 1,
      });
    }
    expect(await classifiche.getClassifica('bari')).toHaveLength(50);
    const conLaPropria = await classifiche.getClassifica('bari', idSquadra);
    expect(conLaPropria).toHaveLength(51);
    expect(conLaPropria.at(-1)).toMatchObject({ idSquadra, posizione: 52, punti: 60, poiRaggiunti: ['castello-svevo'] });
    expect(conLaPropria[0].poiRaggiunti).toEqual([]); // il dettaglio delle altre squadre non si diffonde
  });
});

it('la migrazione 002 converte un database già in uso senza perdere eventi', async () => {
  const db = new DatabasePGlite();
  const leggi = (nome: string) => readFile(new URL(`../migrazioni/${nome}.sql`, import.meta.url), 'utf8');
  await db.eseguiScript(await leggi('001_schema_iniziale'));
  const [squadra, giocatore] = [randomUUID(), randomUUID()];
  await db.eseguiScript(`
    INSERT INTO itinerari (id, titolo, descrizione, mappa) VALUES ('vecchio', 'Vecchio', '-', '{}');
    INSERT INTO punti_di_interesse (id, id_itinerario, ordine, nome, descrizione, storia, lat, lng, raggio_metri, quiz)
      VALUES ('poi', 'vecchio', 1, 'Luogo', '-', '-', 41, 16, 25,
        '{"domanda":"Quale?","opzioni":[{"id":"A","testo":"a"},{"id":"B","testo":"b"}],"idOpzioneCorretta":"B","spiegazione":"-","punti":50}');
    INSERT INTO squadre (id, nome, codice_invito) VALUES ('${squadra}', 'Prova', 'ABC234');
    INSERT INTO giocatori (id, id_squadra, nickname) VALUES ('${giocatore}', '${squadra}', 'anna');
    INSERT INTO registro_eventi (id, tipo, id_giocatore, id_squadra, id_itinerario, id_poi, id_opzione, orario) VALUES
      ('${randomUUID()}', 'POI_RAGGIUNTO', '${giocatore}', '${squadra}', 'vecchio', 'poi', NULL, now() - interval '1 minute'),
      ('${randomUUID()}', 'RISPOSTA_DATA', '${giocatore}', '${squadra}', 'vecchio', 'poi', 'B', now());`);
  await db.eseguiScript(await leggi('002_domande_monumenti_premi'));

  const contenuti = new AdattatoreDatabaseContenuti(db);
  const punti = await contenuti.puntiDellItinerario('vecchio');
  expect(punti[0].domande).toEqual([expect.objectContaining({ id: 'd1', testo: 'Quale?', idOpzioneCorretta: 'B' })]);
  const storico = await new AdattatoreDatabaseEventi(db).leggiEventiSquadra(squadra);
  expect(new RegoleDiGioco(punti).calcolaRisultatoSquadra(storico)).toMatchObject({ punti: 60, poiCompletati: ['poi'] });
  expect(await contenuti.elencaItinerari()).toEqual([]); // l'itinerario nel vecchio formato è ritirato
  await expect(db.eseguiQuery('DELETE FROM registro_eventi')).rejects.toThrow(/sola aggiunta/);
}, 60_000);

it('la cancellazione dei dati personali toglie il nickname e conserva gli eventi', async () => {
  const db = new DatabasePGlite();
  await applicaMigrazioni(db);
  const squadre = new AdattatoreDatabaseSquadre(db);
  const [idSquadra, id] = [randomUUID(), randomUUID()];
  await squadre.creaSquadra({ id: idSquadra, nome: 'Prova', codiceInvito: 'ABC234' });
  await squadre.aggiungiGiocatore(id, idSquadra, 'anna');
  await squadre.anonimizzaGiocatore(id);
  expect(await db.eseguiQuery('SELECT id, nickname FROM giocatori')).toEqual([{ id, nickname: `rimosso-${id}` }]);
}, 60_000);
