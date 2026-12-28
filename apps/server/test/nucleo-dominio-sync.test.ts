import { randomUUID } from 'node:crypto';
import type { EventoDiGioco, PuntoDiInteresse } from '@herithunt/regole';
import { beforeEach, describe, expect, it } from 'vitest';
import { PUNTI_DEMO } from '../src/dati-demo/itinerario-demo.js';
import { AdattatoreInMemoria } from '../src/sync/adattatori/adattatore-in-memoria.js';
import { NucleoDominioSync } from '../src/sync/dominio/nucleo-dominio-sync.js';

const ADESSO = Date.parse('2026-06-01T10:00:00Z');
const anna = { idGiocatore: 'anna', idSquadra: 'squadra' };
const bruno = { idGiocatore: 'bruno', idSquadra: 'squadra' };

const evento = (g: typeof anna, minuto: number, idOpzione?: string): EventoDiGioco => {
  const base = { ...g, id: randomUUID(), idItinerario: 'bari', idPoi: 'castello-svevo', orario: new Date(ADESSO + (minuto - 60) * 60_000).toISOString() };
  return idOpzione ? { ...base, tipo: 'RISPOSTA_DATA', idDomanda: 'd1', idOpzione } : { ...base, tipo: 'POI_RAGGIUNTO' };
};

describe('NucleoDominioSync con adattatore in memoria', () => {
  let memoria: AdattatoreInMemoria;
  let contenuti: PuntoDiInteresse[];
  let nucleo: NucleoDominioSync;
  const punti = async () => (await memoria.getClassifica('bari'))[0]?.punti;

  beforeEach(() => {
    memoria = new AdattatoreInMemoria();
    contenuti = structuredClone(PUNTI_DEMO);
    nucleo = new NucleoDominioSync(memoria, memoria, { puntiDiInteresse: async (id) => (id === 'bari' ? contenuti : undefined) }, () => ADESSO);
  });

  it('conferma un duplicato senza contarlo due volte (Idempotent Receiver)', async () => {
    const eventi = [evento(anna, 1), evento(anna, 2, 'B')];
    await nucleo.sincronizzaEventi(anna, eventi);
    const esito = await nucleo.sincronizzaEventi(anna, eventi);
    expect(esito).toEqual({ confermati: eventi.map((e) => e.id), rifiutati: [] });
    expect(await punti()).toBe(35);
  });

  it('conta una volta due risposte offline della stessa squadra, in qualsiasi ordine (S2)', async () => {
    await nucleo.sincronizzaEventi(bruno, [evento(bruno, 5), evento(bruno, 9, 'B')]);
    await nucleo.sincronizzaEventi(anna, [evento(anna, 1), evento(anna, 4, 'B')]);
    expect(await punti()).toBe(35);
    // Anna ha sincronizzato dopo, ma aveva giocato prima: i punti sono suoi.
    expect(await memoria.getContributi('bari', 'squadra')).toEqual([{ idGiocatore: 'anna', nickname: 'anna', punti: 35 }]);
  });

  it('rifiuta eventi futuri, di altri giocatori o su PoI e domande sconosciuti senza bloccare gli altri', async () => {
    const buono = evento(anna, 1);
    const domandaIgnota = { ...evento(anna, 2, 'B'), idDomanda: 'x' } as EventoDiGioco;
    const esito = await nucleo.sincronizzaEventi(anna, [
      evento(anna, 90), evento(bruno, 1), { ...evento(anna, 1), idPoi: 'x' }, domandaIgnota, buono,
    ]);
    expect(esito.confermati).toEqual([buono.id]);
    expect(esito.rifiutati).toHaveLength(4);
  });

  it('ricalcola i punteggi dal registro quando si corregge la soluzione di un quiz', async () => {
    await nucleo.sincronizzaEventi(anna, [evento(anna, 1), evento(anna, 2, 'A')]);
    expect(await punti()).toBe(10);
    contenuti.find((p) => p.id === 'castello-svevo')!.domande[0].idOpzioneCorretta = 'A';
    await nucleo.ricalcolaItinerario('bari');
    expect(await punti()).toBe(35);
  });

  it('ripara la proiezione se il server si era fermato dopo aver salvato l’evento', async () => {
    const arrivo = evento(anna, 1);
    await memoria.salvaSeNuovo(arrivo);
    await nucleo.sincronizzaEventi(anna, [arrivo]);
    expect(await punti()).toBe(10);
  });
});
