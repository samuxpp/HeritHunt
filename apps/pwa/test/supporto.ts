import type { EventoDiGioco, PacchettoItinerario, PuntoDiInteresse, SessioneGiocatore } from '@herithunt/regole';
import type { EventoBus, IObserver } from '../src/logica/bus-eventi';

const poi = (id: string, lat: number, ordine: number): PuntoDiInteresse => ({
  id, ordine, nome: id, descrizione: '', storia: '', immagine: null, attivo: true,
  geofence: { lat, lng: 16.87, raggioMetri: 25 },
  monumento: { modello: 'generico', lat, lng: 16.87, direzione: 0 },
  domande: ['d1', 'd2'].map((idDomanda) => ({
    id: idDomanda, testo: '?', opzioni: [{ id: 'A', testo: 'a' }, { id: 'B', testo: 'b' }], idOpzioneCorretta: 'B', spiegazione: '', punti: 25,
  })),
  sigillo: { nome: `Sigillo ${id}`, descrizione: '' },
});

export const pacchetto: PacchettoItinerario = {
  id: 'bari', versione: 1, pubblicatoIl: '2026-01-01T00:00:00Z', titolo: 'Bari', descrizione: '',
  mappa: { urlTile: '', zoomMin: 15, zoomMax: 15, limiti: { sud: 0, ovest: 0, nord: 0, est: 0 } },
  puntiDiInteresse: [poi('p1', 41.12, 1), poi('p2', 41.13, 2)],
};

export const sessione: SessioneGiocatore = {
  token: 't', idGiocatore: 'anna', nickname: 'anna', idSquadra: 's', nomeSquadra: 'Squadra', codiceInvito: 'ABC234',
};

export const arrivo = (idPoi: string): EventoDiGioco => ({
  id: crypto.randomUUID(), tipo: 'POI_RAGGIUNTO', idGiocatore: 'anna', idSquadra: 's', idItinerario: 'bari', idPoi,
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
