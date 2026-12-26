import { describe, expect, it } from 'vitest';
import { RegoleDiGioco, type EventoDiGioco, type PuntoDiInteresse } from '../src/index.js';

const poi = (id: string, attivo = true): PuntoDiInteresse => ({
  id, ordine: 1, nome: id, descrizione: '', storia: '', immagine: null, attivo,
  geofence: { lat: 41.9, lng: 12.47, raggioMetri: 25 },
  quiz: { domanda: '?', opzioni: [{ id: 'A', testo: 'a' }, { id: 'B', testo: 'b' }], idOpzioneCorretta: 'B', spiegazione: '', punti: 50 },
});

let n = 0;
const base = (giocatore: string, idPoi: string, minuto: number) => ({
  id: `e${n++}`, idGiocatore: giocatore, idSquadra: 's', idItinerario: 'i', idPoi,
  orario: new Date(Date.UTC(2026, 0, 1, 10, minuto)).toISOString(),
});
const arrivo = (g: string, p: string, m: number): EventoDiGioco => ({ ...base(g, p, m), tipo: 'POI_RAGGIUNTO' });
const risposta = (g: string, p: string, m: number, idOpzione = 'B'): EventoDiGioco => ({ ...base(g, p, m), tipo: 'RISPOSTA_DATA', idOpzione });

describe('RegoleDiGioco', () => {
  const regole = new RegoleDiGioco([poi('p1'), poi('p2')]);

  it('conta una sola volta due risposte corrette della stessa squadra (S2)', () => {
    const storico = [arrivo('anna', 'p1', 1), arrivo('bruno', 'p1', 2), risposta('anna', 'p1', 5), risposta('bruno', 'p1', 4)];
    expect(regole.calcolaRisultatoSquadra(storico).punti).toBe(60);
  });

  it('non dipende dall’ordine di arrivo degli eventi', () => {
    const storico = [arrivo('anna', 'p1', 1), risposta('anna', 'p1', 2, 'A'), arrivo('bruno', 'p1', 3), risposta('bruno', 'p1', 4)];
    expect(regole.calcolaRisultatoSquadra([...storico].reverse())).toEqual(regole.calcolaRisultatoSquadra(storico));
  });

  it('ignora la risposta di chi non ha raggiunto il luogo', () => {
    expect(regole.calcolaRisultatoSquadra([risposta('anna', 'p1', 1)]).punti).toBe(0);
  });

  it('accetta una sola risposta per giocatore', () => {
    const storico = [arrivo('anna', 'p1', 1), risposta('anna', 'p1', 2, 'A'), risposta('anna', 'p1', 3, 'B')];
    expect(regole.calcolaRisultatoSquadra(storico)).toMatchObject({ punti: 10, poiRisolti: [] });
  });

  it('assegna i badge di collaborazione, completamento e accuratezza', () => {
    const storico = [arrivo('anna', 'p1', 1), risposta('anna', 'p1', 2), arrivo('bruno', 'p2', 3), risposta('bruno', 'p2', 4)];
    expect(regole.calcolaRisultatoSquadra(storico)).toEqual({
      punti: 120, poiRisolti: ['p1', 'p2'],
      badge: ['prima-tappa', 'gioco-di-squadra', 'itinerario-completo', 'senza-errori'],
    });
  });

  it('non richiede i PoI disattivati per completare l’itinerario', () => {
    const conDisattivato = new RegoleDiGioco([poi('p1'), poi('p2', false)]);
    const storico = [arrivo('anna', 'p1', 1), risposta('anna', 'p1', 2)];
    expect(conDisattivato.calcolaRisultatoSquadra(storico).badge).toContain('itinerario-completo');
  });
});
