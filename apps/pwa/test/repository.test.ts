import 'fake-indexeddb/auto';
import type { EventoDiGioco } from '@herithunt/regole';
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
  const risposta = { idItinerario: 'roma', idPoi: 'p1', idOpzione: 'B', corretta: true };
  const eventoRisposta = (): EventoDiGioco => ({ ...arrivo('p1'), tipo: 'RISPOSTA_DATA', idOpzione: 'B' });
  const prima = async () => (await repository.missioniDellItinerario('roma'))[0];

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
    await repository.salvaRisposta(risposta, evento);
    expect(await prima()).toMatchObject({ stato: 'completata', risposta, outbox: 'in_attesa' });
    expect(await repository.getEventiOutbox()).toEqual([evento]);
  });

  it('mantiene l’ordine di creazione e toglie dalla coda confermati e rifiutati', async () => {
    const [a, b, c] = [arrivo('p1'), eventoRisposta(), arrivo('p2')];
    await repository.salvaArrivo(a);
    await repository.salvaRisposta(risposta, b);
    await repository.salvaArrivo(c);
    expect((await repository.getEventiOutbox()).map((e) => e.id)).toEqual([a.id, b.id, c.id]);
    await repository.segnaEventiSincronizzati([a.id]);
    await repository.segnaEventiRifiutati([{ id: b.id, motivo: 'prova' }]);
    await repository.eliminaEventiConfermati();
    expect((await repository.getEventiOutbox()).map((e) => e.id)).toEqual([c.id]);
    expect((await prima()).outbox).toBe('rifiutato');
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
  const conStessoId: EventoDiGioco = { ...evento, tipo: 'RISPOSTA_DATA', idPoi: 'p1', idOpzione: 'B' };
  await expect(repository.salvaRisposta({ idItinerario: 'roma', idPoi: 'p1', idOpzione: 'B', corretta: true }, conStessoId)).rejects.toThrow();
  expect((await repository.missioniDellItinerario('roma'))[0]).toMatchObject({ stato: 'bloccata', risposta: undefined });
});
