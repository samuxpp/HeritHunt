import 'fake-indexeddb/auto';
import type { EventoDiGioco } from '@herithunt/regole';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import type { IRepositoryDati } from '../src/persistenza/repository-dati';
import { RepositoryInMemoria } from '../src/persistenza/repository-in-memoria';
import { RepositoryIndexedDB } from '../src/persistenza/repository-indexeddb';
import { arrivo, pacchetto, sessione } from './supporto';

// Gli stessi test su entrambe le implementazioni: quella in memoria non deve discostarsi da quella reale.
describe.each<[string, () => IRepositoryDati]>([
  ['RepositoryInMemoria', () => new RepositoryInMemoria()],
  ['RepositoryIndexedDB', () => new RepositoryIndexedDB(crypto.randomUUID())],
])('%s', (_, crea) => {
  let repository: IRepositoryDati;
  const risposta = { idItinerario: 'bari', idPoi: 'p1', idDomanda: 'd1', idOpzione: 'B', corretta: true };
  const eventoRisposta = (): EventoDiGioco => ({ ...arrivo('p1'), tipo: 'RISPOSTA_DATA', idDomanda: 'd1', idOpzione: 'B' });
  const prima = async () => (await repository.missioniDellItinerario('bari'))[0];

  beforeEach(async () => {
    repository = crea();
    await repository.salvaPacchetto(pacchetto);
  });

  it('registra una sola volta l’arrivo e sblocca la missione', async () => {
    expect(await repository.salvaArrivo(arrivo('p1'))).toBe(true);
    expect(await repository.salvaArrivo(arrivo('p1'))).toBe(false);
    expect(await repository.getEventiOutbox()).toHaveLength(1);
    expect((await prima()).stato).toBe('disponibile');
  });

  it('salva insieme risposta, stato della missione ed evento', async () => {
    const evento = eventoRisposta();
    await repository.salvaRisposta(risposta, evento, 'inCorso');
    expect(await prima()).toMatchObject({ stato: 'inCorso', risposte: [risposta], outbox: 'in_attesa' });
    expect(await repository.getEventiOutbox()).toEqual([evento]);
  });

  it('mantiene l’ordine di creazione e toglie dalla coda confermati e rifiutati', async () => {
    const [a, b, c] = [arrivo('p1'), eventoRisposta(), arrivo('p2')];
    await repository.salvaArrivo(a);
    await repository.salvaRisposta(risposta, b, 'completata');
    await repository.salvaArrivo(c);
    expect((await repository.getEventiOutbox()).map((e) => e.id)).toEqual([a.id, b.id, c.id]);
    await repository.segnaEventiSincronizzati([a.id]);
    await repository.segnaEventiRifiutati([{ id: b.id, motivo: 'prova' }]);
    await repository.eliminaEventiConfermati();
    expect((await repository.getEventiOutbox()).map((e) => e.id)).toEqual([c.id]);
    expect((await prima()).outbox).toBe('rifiutato');
  });

  it('ricorda i premi già annunciati', async () => {
    expect(await repository.getPremiVisti('bari')).toEqual([]);
    await repository.salvaPremiVisti('bari', ['badge:prima-tappa']);
    expect(await repository.getPremiVisti('bari')).toEqual(['badge:prima-tappa']);
  });

  it('uscendo dalla squadra cancella i progressi ma non i contenuti', async () => {
    await repository.salvaSessione(sessione);
    await repository.salvaArrivo(arrivo('p1'));
    await repository.esciDallaSquadra();
    expect(await repository.getSessione()).toBeUndefined();
    expect(await repository.getEventiOutbox()).toEqual([]);
    expect((await prima()).stato).toBe('bloccata');
  });
});

it('RepositoryIndexedDB: se l’evento non si può accodare, nemmeno la risposta viene salvata', async () => {
  const repository = new RepositoryIndexedDB(crypto.randomUUID());
  await repository.salvaPacchetto(pacchetto);
  const evento = arrivo('p2');
  await repository.salvaArrivo(evento);
  const conStessoId: EventoDiGioco = { ...evento, tipo: 'RISPOSTA_DATA', idPoi: 'p1', idDomanda: 'd1', idOpzione: 'B' };
  await expect(repository.salvaRisposta({ idItinerario: 'bari', idPoi: 'p1', idDomanda: 'd1', idOpzione: 'B', corretta: true }, conStessoId, 'completata')).rejects.toThrow();
  expect((await repository.missioniDellItinerario('bari'))[0]).toMatchObject({ stato: 'bloccata', risposte: [] });
});

it('aggiornando l’app conserva la squadra e scarta i dati nel formato con una sola domanda', async () => {
  const nome = `prova-${crypto.randomUUID()}`;
  const vecchio = new Dexie(nome);
  vecchio.version(1).stores({ storeDatiGioco: 'chiave', storeOutbox: '++sequenza, &idEvento, stato' });
  await vecchio.table('storeDatiGioco').bulkPut([
    { chiave: 'gioco:sessione', valore: sessione }, { chiave: 'gioco:risposta:roma:pantheon', valore: { corretta: true } },
  ]);
  await vecchio.table('storeOutbox').add({ idEvento: 'e1', stato: 'in_attesa', evento: { id: 'e1' } });
  vecchio.close();

  const repository = new RepositoryIndexedDB(nome);
  expect(await repository.getSessione()).toEqual(sessione);
  expect(await repository.getEventiOutbox()).toEqual([]);
});
