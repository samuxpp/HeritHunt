import type { EventoDiGioco, PacchettoItinerario, PuntoDiInteresse, SessioneGiocatore } from '@herithunt/regole';
import type { EventoBus, IObserver } from '../src/logica/bus-eventi';

const poi = (id: string, lat: number, ordine: number): PuntoDiInteresse => ({
  id, ordine, nome: id, descrizione: '', storia: '', immagine: null, attivo: true,
  geofence: { lat, lng: 12.47, raggioMetri: 25 },
  quiz: { domanda: '?', opzioni: [{ id: 'A', testo: 'a' }, { id: 'B', testo: 'b' }], idOpzioneCorretta: 'B', spiegazione: '', punti: 50 },
});

export const pacchetto: PacchettoItinerario = {
  id: 'roma', versione: 1, pubblicatoIl: '2026-01-01T00:00:00Z', titolo: 'Roma', descrizione: '',
  mappa: { urlTile: '', zoomMin: 15, zoomMax: 15, limiti: { sud: 0, ovest: 0, nord: 0, est: 0 } },
  puntiDiInteresse: [poi('p1', 41.9, 1), poi('p2', 41.91, 2)],
};

export const sessione: SessioneGiocatore = {
  token: 't', idGiocatore: 'anna', nickname: 'anna', idSquadra: 's', nomeSquadra: 'Squadra', codiceInvito: 'ABC234',
};

export const arrivo = (idPoi: string): EventoDiGioco => ({
  id: crypto.randomUUID(), tipo: 'POI_RAGGIUNTO', idGiocatore: 'anna', idSquadra: 's', idItinerario: 'roma', idPoi,
  orario: new Date().toISOString(),
});

export class Registratore implements IObserver {
  readonly eventi: EventoBus[] = [];
  notify(evento: EventoBus) {
    this.eventi.push(evento);
  }
  tipo<T extends EventoBus['tipo']>(tipo: T) {
    return this.eventi.filter((e): e is Extract<EventoBus, { tipo: T }> => e.tipo === tipo);
  }
}
