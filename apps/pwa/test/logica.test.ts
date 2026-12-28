import type { EventoDiGioco, RispostaSync } from '@herithunt/regole';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BusEventi } from '../src/logica/bus-eventi';
import { CodaEventi } from '../src/logica/coda-eventi';
import { LogicaDiGioco } from '../src/logica/logica-di-gioco';
import { Missione } from '../src/logica/missione';
import { nuovoId } from '../src/logica/nuovo-id';
import { componiPremi, premiNuovi } from '../src/logica/premi';
import { RepositoryInMemoria } from '../src/persistenza/repository-in-memoria';
import { calcolaAttesa, GestoreSync, type ITrasportoSync } from '../src/servizi/gestore-sync';
import { pacchetto, Registratore, sessione } from './supporto';

const svuotaPromesse = () => vi.advanceTimersByTimeAsync(0);

describe('Missione (State)', () => {
  it('percorre i cinque stati in ordine', () => {
    const missione = new Missione(pacchetto.puntiDiInteresse[0]);
    const passi = [missione.entraInGeofence, missione.avviaQuiz, () => missione.inviaRisposta(), missione.confermaSync];
    const stati = passi.map((passo) => { passo(); return missione.stato; });
    expect(stati).toEqual(['disponibile', 'inCorso', 'completata', 'sincronizzata']);
  });

  it('ignora le operazioni non ammesse nello stato corrente', () => {
    const missione = new Missione(pacchetto.puntiDiInteresse[0]);
    expect([missione.avviaQuiz(), missione.inviaRisposta(), missione.confermaSync()]).toEqual([false, false, false]);
    expect(missione.stato).toBe('bloccata');
    expect(new Missione(missione.poi, 'completata').inviaRisposta()).toBe(false);
  });

  it('resta in corso finché non arriva la risposta all’ultima domanda', () => {
    const missione = new Missione(pacchetto.puntiDiInteresse[0], 'inCorso');
    expect(missione.statoDopoRisposta(false)).toBe('inCorso');
    missione.inviaRisposta(false);
    expect(missione.stato).toBe('inCorso');
    missione.inviaRisposta(true);
    expect(missione.stato).toBe('completata');
  });
});

it('BusEventi: l’errore di un osservatore non blocca gli altri', () => {
  const errore = vi.spyOn(console, 'error').mockImplementation(() => {});
  const bus = new BusEventi();
  const registratore = new Registratore();
  bus.addObserver({ notify: () => { throw new Error('guasto'); } });
  bus.addObserver(registratore);
  bus.publish({ tipo: 'EVENTO_ACCODATO' });
  bus.removeObserver(registratore);
  bus.publish({ tipo: 'EVENTO_ACCODATO' });
  expect(registratore.eventi).toHaveLength(1);
  errore.mockRestore();
});

describe('Partita offline e sincronizzazione', () => {
  let repository: RepositoryInMemoria;
  let bus: BusEventi;
  let logica: LogicaDiGioco;
  let rete: { attiva: boolean; ricevuti: EventoDiGioco[][] };

  const propria = { badge: [], poiRaggiunti: ['p1'], domandeRisolte: ['p1/d1', 'p1/d2'], poiCompletati: ['p1'] };
  const trasporto: ITrasportoSync = {
    async invia(_token, _itinerario, eventi): Promise<RispostaSync> {
      if (!rete.attiva) throw new TypeError('rete assente');
      rete.ricevuti.push(eventi);
      return {
        confermati: eventi.map((e) => e.id), rifiutati: [], versioneContenuti: 1,
        classifica: [{ posizione: 1, idSquadra: 's', nomeSquadra: 'Squadra', punti: 60, ...propria }],
      };
    },
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    repository = new RepositoryInMemoria();
    bus = new BusEventi();
    rete = { attiva: false, ricevuti: [] };
    await repository.salvaPacchetto(pacchetto);
    await repository.salvaSessione(sessione);
    logica = new LogicaDiGioco(repository, bus);
    new CodaEventi(repository, bus, () => 'bari');
    await logica.caricaMissioni('bari');
  });
  afterEach(() => vi.useRealTimers());

  const giocaPrimaTappa = async () => {
    bus.publish({ tipo: 'POI_RAGGIUNTO', idPoi: 'p1' });
    await svuotaPromesse();
    await logica.avviaQuiz('p1');
    await logica.registraRisposta('p1', 'd1', 'B');
    await logica.registraRisposta('p1', 'd2', 'B');
    await svuotaPromesse();
  };

  it('completa la missione senza rete e mostra il punteggio provvisorio (S1)', async () => {
    await giocaPrimaTappa();
    expect(logica.elencoMissioni()[0].missione.stato).toBe('completata');
    expect(await logica.punteggioProvvisorio()).toEqual({ punti: 60, inAttesa: 3 });
  });

  it('non apre il quiz di una missione bloccata e non accetta due risposte alla stessa domanda', async () => {
    expect(await logica.avviaQuiz('p1')).toBe(false);
    bus.publish({ tipo: 'POI_RAGGIUNTO', idPoi: 'p1' });
    await svuotaPromesse();
    await logica.avviaQuiz('p1');
    const esiti = await Promise.all([logica.registraRisposta('p1', 'd1', 'A'), logica.registraRisposta('p1', 'd1', 'B')]);
    expect(esiti).toEqual([true, false]);
    expect(await logica.registraRisposta('p1', 'd1', 'B')).toBe(false);
    expect(logica.elencoMissioni()[0].missione.stato).toBe('inCorso'); // manca ancora la seconda domanda
  });

  it('assegna subito sigillo e grado della tappa completata, senza aspettare la rete', async () => {
    await giocaPrimaTappa();
    const missioni = await repository.missioniDellItinerario('bari');
    const premi = componiPremi(missioni, 60);
    expect(premiNuovi(premi, []).map((p) => p.id)).toEqual(['sigillo:p1', 'badge:prima-tappa', 'badge:meta-percorso']);
    expect(premi.find((p) => p.id === 'sigillo:p1')?.dorato).toBe(true);
    expect(premiNuovi(premi, premi.map((p) => p.id))).toEqual([]);
  });

  it('riprova con attese crescenti e riparte subito quando torna la rete', async () => {
    const gestore = new GestoreSync(repository, trasporto, bus, () => 'bari');
    const invia = vi.spyOn(trasporto, 'invia');
    await giocaPrimaTappa();
    const iniziali = invia.mock.calls.length;
    await vi.advanceTimersByTimeAsync(2_000);
    expect(invia.mock.calls.length).toBe(iniziali + 1);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(invia.mock.calls.length).toBe(iniziali + 1);

    rete.attiva = true;
    gestore.riprovaSubito();
    await svuotaPromesse();
    expect(rete.ricevuti[0].map((e) => e.tipo)).toEqual(['POI_RAGGIUNTO', 'RISPOSTA_DATA', 'RISPOSTA_DATA']);
    expect(await repository.getEventiOutbox()).toEqual([]);
    expect(logica.elencoMissioni()[0].missione.stato).toBe('sincronizzata');
    expect(await logica.punteggioProvvisorio()).toEqual({ punti: 60, inAttesa: 0 });
    invia.mockRestore();
  });

  it('alla riapertura ritrova lo stato e recupera una conferma arrivata ad app chiusa', async () => {
    await giocaPrimaTappa();
    await repository.segnaEventiSincronizzati((await repository.getEventiOutbox()).map((e) => e.id));
    const riaperta = new LogicaDiGioco(repository, new BusEventi());
    await riaperta.caricaMissioni('bari');
    expect(riaperta.elencoMissioni().map((m) => m.missione.stato)).toEqual(['sincronizzata', 'bloccata']);
  });
});

it('crea UUID validi anche senza crypto.randomUUID, che manca in HTTP', () => {
  const { getRandomValues } = crypto;
  vi.stubGlobal('crypto', { getRandomValues: getRandomValues.bind(crypto) });
  const ids = [nuovoId(), nuovoId()];
  vi.unstubAllGlobals();
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(ids[0]).not.toBe(ids[1]);
});

it('il backoff raddoppia fino a 5 minuti, con variazione casuale', () => {
  expect([0, 1, 2, 20].map((n) => calcolaAttesa(n, 0))).toEqual([2_000, 4_000, 8_000, 300_000]);
  expect(calcolaAttesa(1, 1)).toBe(3_200);
});
