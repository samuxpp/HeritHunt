import type { ContributoGiocatore, EventoDiGioco, VoceClassifica } from '@herithunt/regole';
import { type AggiornamentoProiezione, type IArchivioClassifiche, type IRegistroEventi, POSIZIONI_IN_CLASSIFICA } from '../dominio/porte.js';

/** Implementa entrambe le porte in uscita, per provare il nucleo senza database. */
export class AdattatoreInMemoria implements IRegistroEventi, IArchivioClassifiche {
  private readonly eventi = new Map<string, EventoDiGioco>();
  private readonly classifiche = new Map<string, Map<string, AggiornamentoProiezione>>();

  async salvaSeNuovo(evento: EventoDiGioco): Promise<boolean> {
    if (this.eventi.has(evento.id)) return false;
    this.eventi.set(evento.id, evento);
    return true;
  }

  async leggiEventiSquadra(idSquadra: string): Promise<EventoDiGioco[]> {
    return [...this.eventi.values()].filter((e) => e.idSquadra === idSquadra);
  }

  async squadreDellItinerario(idItinerario: string): Promise<string[]> {
    return [...new Set([...this.eventi.values()].filter((e) => e.idItinerario === idItinerario).map((e) => e.idSquadra))];
  }

  async aggiornaProiezione(idSquadra: string, idItinerario: string, dati: AggiornamentoProiezione): Promise<void> {
    const classifica = this.classifiche.get(idItinerario) ?? new Map<string, AggiornamentoProiezione>();
    this.classifiche.set(idItinerario, classifica);
    if (dati.eventiConsiderati >= (classifica.get(idSquadra)?.eventiConsiderati ?? 0)) classifica.set(idSquadra, dati);
  }

  /** Qui non esiste un elenco dei giocatori: compare solo chi ha portato punti, con l'id al posto del nickname. */
  async getContributi(idItinerario: string, idSquadra: string): Promise<ContributoGiocatore[]> {
    return Object.entries(this.classifiche.get(idItinerario)?.get(idSquadra)?.contributi ?? {})
      .map(([idGiocatore, punti]) => ({ idGiocatore, nickname: idGiocatore, punti }))
      .sort((a, b) => b.punti - a.punti);
  }

  async getClassifica(idItinerario: string, propria?: string): Promise<VoceClassifica[]> {
    const voci = [...(this.classifiche.get(idItinerario) ?? [])];
    return voci
      .map(([idSquadra, { punti, badge, poiRaggiunti, domandeRisolte, poiCompletati }]) => ({
        posizione: 1 + voci.filter(([, altra]) => altra.punti > punti).length,
        idSquadra, nomeSquadra: idSquadra, punti, badge,
        ...(idSquadra === propria
          ? { poiRaggiunti, domandeRisolte, poiCompletati }
          : { poiRaggiunti: [], domandeRisolte: [], poiCompletati: [] }),
      }))
      .sort((a, b) => a.posizione - b.posizione)
      .filter((v, i) => i < POSIZIONI_IN_CLASSIFICA || v.idSquadra === propria);
  }
}
