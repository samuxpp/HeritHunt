import { describe, expect, it } from 'vitest';
import { gradoPerPunti, gradoSuccessivo, RegoleDiGioco, type EventoDiGioco, type PuntoDiInteresse } from '../src/index.js';

const domanda = (id: string) => ({
  id, testo: '?', opzioni: [{ id: 'A', testo: 'a' }, { id: 'B', testo: 'b' }], idOpzioneCorretta: 'B', spiegazione: '', punti: 25,
});
const poi = (id: string, attivo = true): PuntoDiInteresse => ({
  id, ordine: 1, nome: id, descrizione: '', storia: '', immagine: null, attivo,
  geofence: { lat: 41.1, lng: 16.8, raggioMetri: 25 },
  monumento: { modello: 'generico', lat: 41.1, lng: 16.8, direzione: 0 },
  domande: [domanda('d1'), domanda('d2')],
  sigillo: { nome: id, descrizione: '' },
});

let n = 0;
const base = (giocatore: string, idPoi: string, minuto: number) => ({
  id: `e${n++}`, idGiocatore: giocatore, idSquadra: 's', idItinerario: 'i', idPoi,
  orario: new Date(Date.UTC(2026, 0, 1, 10, minuto)).toISOString(),
});
const arrivo = (g: string, p: string, m: number): EventoDiGioco => ({ ...base(g, p, m), tipo: 'POI_RAGGIUNTO' });
const risposta = (g: string, p: string, m: number, idDomanda = 'd1', idOpzione = 'B'): EventoDiGioco =>
  ({ ...base(g, p, m), tipo: 'RISPOSTA_DATA', idDomanda, idOpzione });

describe('RegoleDiGioco', () => {
  const regole = new RegoleDiGioco([poi('p1'), poi('p2')]);

  it('conta una sola volta due risposte corrette alla stessa domanda (S2)', () => {
    const storico = [arrivo('anna', 'p1', 1), arrivo('bruno', 'p1', 2), risposta('anna', 'p1', 5), risposta('bruno', 'p1', 4)];
    expect(regole.calcolaRisultatoSquadra(storico).punti).toBe(35);
  });

  it('attribuisce ogni punto a chi lo ha fatto ottenere: la somma dei contributi è il totale', () => {
    const storico = [
      arrivo('anna', 'p1', 1), arrivo('bruno', 'p1', 2), risposta('bruno', 'p1', 3), risposta('anna', 'p1', 4),
      risposta('anna', 'p1', 5, 'd2'), arrivo('carla', 'p1', 6), risposta('carla', 'p1', 7),
    ];
    expect(regole.calcolaRisultatoSquadra(storico)).toMatchObject({ punti: 60, contributi: { anna: 35, bruno: 25 } });
  });

  it('non dipende dall’ordine di arrivo degli eventi', () => {
    const storico = [arrivo('anna', 'p1', 1), risposta('anna', 'p1', 2, 'd1', 'A'), arrivo('bruno', 'p1', 3), risposta('bruno', 'p1', 4)];
    expect(regole.calcolaRisultatoSquadra([...storico].reverse())).toEqual(regole.calcolaRisultatoSquadra(storico));
  });

  it('ignora la risposta di chi non ha raggiunto il luogo', () => {
    expect(regole.calcolaRisultatoSquadra([risposta('anna', 'p1', 1)]).punti).toBe(0);
  });

  it('accetta una sola risposta per giocatore a ogni domanda', () => {
    const storico = [arrivo('anna', 'p1', 1), risposta('anna', 'p1', 2, 'd1', 'A'), risposta('anna', 'p1', 3, 'd1', 'B')];
    expect(regole.calcolaRisultatoSquadra(storico)).toMatchObject({ punti: 10, domandeRisolte: [] });
  });

  it('completa la tappa solo quando la squadra ha risposto a tutte le domande', () => {
    const parziale = [arrivo('anna', 'p1', 1), risposta('anna', 'p1', 2)];
    expect(regole.calcolaRisultatoSquadra(parziale)).toMatchObject({ punti: 35, badge: [], poiCompletati: [] });
    const completa = [...parziale, risposta('anna', 'p1', 3, 'd2', 'A')];
    expect(regole.calcolaRisultatoSquadra(completa)).toMatchObject({
      punti: 35, poiCompletati: ['p1'], domandeRisolte: ['p1/d1'], badge: ['prima-tappa', 'meta-percorso'],
    });
  });

  it('assegna i badge di collaborazione, completamento e accuratezza', () => {
    const storico = ['p1', 'p2'].flatMap((p, i) => {
      const giocatore = i === 0 ? 'anna' : 'bruno';
      return [arrivo(giocatore, p, 1), risposta(giocatore, p, 2), risposta(giocatore, p, 3, 'd2')];
    });
    expect(regole.calcolaRisultatoSquadra(storico)).toEqual({
      punti: 120, contributi: { anna: 60, bruno: 60 }, poiRaggiunti: ['p1', 'p2'], poiCompletati: ['p1', 'p2'],
      domandeRisolte: ['p1/d1', 'p2/d1', 'p1/d2', 'p2/d2'],
      badge: ['prima-tappa', 'tappa-perfetta', 'gioco-di-squadra', 'meta-percorso', 'itinerario-completo', 'senza-errori'],
    });
  });

  it('non richiede i PoI disattivati per completare l’itinerario', () => {
    const conDisattivato = new RegoleDiGioco([poi('p1'), poi('p2', false)]);
    const storico = [arrivo('anna', 'p1', 1), risposta('anna', 'p1', 2), risposta('anna', 'p1', 3, 'd2')];
    expect(conDisattivato.calcolaRisultatoSquadra(storico).badge).toContain('itinerario-completo');
  });
});

it('i gradi dipendono dai punti accumulati', () => {
  expect([0, 99, 100, 5000].map((p) => gradoPerPunti(p).id)).toEqual(['forestiero', 'forestiero', 'viandante', 'maestro']);
  expect(gradoSuccessivo(100)?.id).toBe('mercante');
  expect(gradoSuccessivo(5000)).toBeUndefined();
});
