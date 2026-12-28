import type {
  ContributoGiocatore, EventoDiGioco, EventoRifiutato, PacchettoItinerario, SessioneGiocatore, VoceClassifica,
} from '@herithunt/regole';
import { componiMissioni, type IRepositoryDati, type Risposta, type StatoMissione, type StatoOutbox } from './repository-dati';

/** Versione per i test: stesso comportamento di RepositoryIndexedDB, senza browser. */
export class RepositoryInMemoria implements IRepositoryDati {
  private readonly storeDati = new Map<string, unknown>();
  private storeOutbox: { evento: EventoDiGioco; stato: StatoOutbox }[] = [];

  async salvaPacchetto(pacchetto: PacchettoItinerario) {
    this.storeDati.set(`pacchetto:${pacchetto.id}`, pacchetto);
  }
  async getPacchetto(idItinerario: string) {
    return this.storeDati.get(`pacchetto:${idItinerario}`) as PacchettoItinerario | undefined;
  }
  async getPuntiDiInteresse(idItinerario: string) {
    return (await this.getPacchetto(idItinerario))?.puntiDiInteresse ?? [];
  }
  async missioniDellItinerario(idItinerario: string) {
    return componiMissioni(await this.getPuntiDiInteresse(idItinerario), (idPoi) => ({
      stato: this.storeDati.get(`gioco:missione:${idItinerario}:${idPoi}`) as StatoMissione | undefined,
      risposte: [...this.storeDati]
        .filter(([chiave]) => chiave.startsWith(`gioco:risposta:${idItinerario}:${idPoi}:`)).map(([, valore]) => valore as Risposta),
    }), this.storeOutbox.filter((v) => v.evento.idItinerario === idItinerario));
  }

  async salvaRisposta(risposta: Risposta, evento: EventoDiGioco, stato: StatoMissione) {
    this.storeDati.set(`gioco:risposta:${risposta.idItinerario}:${risposta.idPoi}:${risposta.idDomanda}`, risposta);
    await this.salvaStatoMissione(risposta.idItinerario, risposta.idPoi, stato);
    this.storeOutbox.push({ evento, stato: 'in_attesa' });
  }
  async salvaArrivo(evento: EventoDiGioco) {
    const stato = this.storeDati.get(`gioco:missione:${evento.idItinerario}:${evento.idPoi}`) ?? 'bloccata';
    if (stato !== 'bloccata') return false;
    await this.salvaStatoMissione(evento.idItinerario, evento.idPoi, 'disponibile');
    this.storeOutbox.push({ evento, stato: 'in_attesa' });
    return true;
  }
  async salvaStatoMissione(idItinerario: string, idPoi: string, stato: StatoMissione) {
    this.storeDati.set(`gioco:missione:${idItinerario}:${idPoi}`, stato);
  }

  async getEventiOutbox() {
    return this.storeOutbox.filter((v) => v.stato === 'in_attesa').map((v) => v.evento);
  }
  async segnaEventiSincronizzati(ids: string[]) {
    for (const voce of this.storeOutbox) if (ids.includes(voce.evento.id)) voce.stato = 'confermato';
  }
  async segnaEventiRifiutati(rifiutati: EventoRifiutato[]) {
    for (const voce of this.storeOutbox) if (rifiutati.some((r) => r.id === voce.evento.id)) voce.stato = 'rifiutato';
  }
  async eliminaEventiConfermati() {
    this.storeOutbox = this.storeOutbox.filter((v) => v.stato !== 'confermato');
  }

  async getSessione() {
    return this.storeDati.get('gioco:sessione') as SessioneGiocatore | undefined;
  }
  async salvaSessione(sessione: SessioneGiocatore) {
    this.storeDati.set('gioco:sessione', sessione);
  }
  async getClassifica(idItinerario: string) {
    return (this.storeDati.get(`gioco:classifica:${idItinerario}`) as VoceClassifica[] | undefined) ?? [];
  }
  async salvaClassifica(idItinerario: string, classifica: VoceClassifica[]) {
    this.storeDati.set(`gioco:classifica:${idItinerario}`, classifica);
  }
  async getContributi(idItinerario: string) {
    return (this.storeDati.get(`gioco:contributi:${idItinerario}`) as ContributoGiocatore[] | undefined) ?? [];
  }
  async salvaContributi(idItinerario: string, contributi: ContributoGiocatore[]) {
    this.storeDati.set(`gioco:contributi:${idItinerario}`, contributi);
  }
  async getPremiVisti(idItinerario: string) {
    return (this.storeDati.get(`gioco:premi-visti:${idItinerario}`) as string[] | undefined) ?? [];
  }
  async salvaPremiVisti(idItinerario: string, premi: string[]) {
    this.storeDati.set(`gioco:premi-visti:${idItinerario}`, premi);
  }
  async esciDallaSquadra() {
    for (const chiave of [...this.storeDati.keys()]) if (chiave.startsWith('gioco:')) this.storeDati.delete(chiave);
    this.storeOutbox = [];
  }
}
