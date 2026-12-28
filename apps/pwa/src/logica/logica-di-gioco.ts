import { chiaveDomanda, type EventoDiGioco, RegoleDiGioco } from '@herithunt/regole';
import type { DatiMissione, IRepositoryDati, Risposta } from '../persistenza/repository-dati';
import type { EventoBus, IObservable, IObserver } from './bus-eventi';
import { Missione } from './missione';
import { nuovoId } from './nuovo-id';

export interface MissioneInGioco extends Omit<DatiMissione, 'stato'> {
  missione: Missione;
}

/** Regole della partita sul client. Non conosce GPS, rete né IndexedDB. */
export class LogicaDiGioco implements IObserver {
  private idItinerario = '';
  private missioni = new Map<string, MissioneInGioco>();
  private readonly risposteInCorso = new Set<string>();

  constructor(private readonly repository: IRepositoryDati, private readonly bus: IObservable) {
    bus.addObserver(this);
  }

  async caricaMissioni(idItinerario: string): Promise<void> {
    const dati = await this.repository.missioniDellItinerario(idItinerario);
    this.idItinerario = idItinerario;
    this.missioni = new Map(dati.map(({ stato, ...resto }) => [resto.poi.id, { ...resto, missione: new Missione(resto.poi, stato) }]));
    // La conferma può essere arrivata mentre l'app era chiusa (Background Sync).
    for (const m of this.missioni.values()) if (!m.outbox) await this.confermaSync(m.missione);
    this.bus.publish({ tipo: 'MISSIONI_AGGIORNATE' });
  }

  elencoMissioni(): MissioneInGioco[] {
    return [...this.missioni.values()];
  }

  async notify(evento: EventoBus): Promise<void> {
    if (evento.tipo === 'POI_RAGGIUNTO') {
      // Qui cambia solo lo stato in memoria: lo salva CodaEventi, insieme all'evento di arrivo.
      if (this.missioni.get(evento.idPoi)?.missione.entraInGeofence()) this.bus.publish({ tipo: 'MISSIONI_AGGIORNATE' });
    } else if (evento.tipo === 'ESITO_SYNC') {
      for (const { poi, outbox } of await this.repository.missioniDellItinerario(this.idItinerario)) {
        const voce = this.missioni.get(poi.id);
        if (!voce) continue;
        voce.outbox = outbox;
        if (!outbox) await this.confermaSync(voce.missione);
      }
      this.bus.publish({ tipo: 'MISSIONI_AGGIORNATE' });
    }
  }

  async avviaQuiz(idPoi: string): Promise<boolean> {
    const voce = this.missioni.get(idPoi);
    if (!voce?.missione.avviaQuiz()) return false;
    await this.repository.salvaStatoMissione(this.idItinerario, idPoi, voce.missione.stato);
    this.bus.publish({ tipo: 'MISSIONI_AGGIORNATE' });
    return true;
  }

  /** Fase A della figura 1.1: evento con UUID, transazione atomica, poi aggiornamento dell'interfaccia. */
  async registraRisposta(idPoi: string, idDomanda: string, idOpzione: string): Promise<boolean> {
    const voce = this.missioni.get(idPoi);
    const sessione = await this.repository.getSessione();
    const domandaAperta = voce?.poi.domande.some((d) => d.id === idDomanda) && !voce.risposte.some((r) => r.idDomanda === idDomanda);
    if (!voce?.missione.puoRispondere || !domandaAperta || !sessione || this.risposteInCorso.has(idPoi)) return false;

    this.risposteInCorso.add(idPoi);
    try {
      const evento: EventoDiGioco = {
        id: nuovoId(), tipo: 'RISPOSTA_DATA', idGiocatore: sessione.idGiocatore, idSquadra: sessione.idSquadra,
        idItinerario: this.idItinerario, idPoi, idDomanda, idOpzione, orario: new Date().toISOString(),
      };
      const corretta = new RegoleDiGioco([voce.poi]).verificaRisposta(evento);
      const risposta: Risposta = { idItinerario: this.idItinerario, idPoi, idDomanda, idOpzione, corretta };
      const ultima = voce.risposte.length + 1 >= voce.poi.domande.length;
      await this.repository.salvaRisposta(risposta, evento, voce.missione.statoDopoRisposta(ultima));
      voce.missione.inviaRisposta(ultima);
      voce.risposte = [...voce.risposte, risposta];
      voce.outbox = 'in_attesa';
    } finally {
      this.risposteInCorso.delete(idPoi);
    }
    this.bus.publish({ tipo: 'MISSIONI_AGGIORNATE' });
    this.bus.publish({ tipo: 'EVENTO_ACCODATO' });
    return true;
  }

  /** Punti ufficiali della squadra più quelli degli eventi non ancora sincronizzati. */
  async punteggioProvvisorio(): Promise<{ punti: number; inAttesa: number }> {
    const sessione = await this.repository.getSessione();
    const squadra = (await this.repository.getClassifica(this.idItinerario)).find((v) => v.idSquadra === sessione?.idSquadra);
    const regole = new RegoleDiGioco(await this.repository.getPuntiDiInteresse(this.idItinerario));
    const eventi = (await this.repository.getEventiOutbox()).filter((e) => e.idItinerario === this.idItinerario);
    const giaContato = (e: EventoDiGioco) => (e.tipo === 'POI_RAGGIUNTO'
      ? squadra?.poiRaggiunti.includes(e.idPoi)
      : squadra?.domandeRisolte.includes(chiaveDomanda(e.idPoi, e.idDomanda)));
    return {
      punti: eventi.filter((e) => !giaContato(e)).reduce((somma, e) => somma + regole.calcolaPunteggio(e), squadra?.punti ?? 0),
      inAttesa: eventi.length,
    };
  }

  private async confermaSync(missione: Missione): Promise<void> {
    if (missione.confermaSync()) await this.repository.salvaStatoMissione(this.idItinerario, missione.poi.id, missione.stato);
  }
}
