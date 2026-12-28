import type {
  ContributoGiocatore, EventoDiGioco, EventoRifiutato, PacchettoItinerario, SessioneGiocatore, VoceClassifica,
} from '@herithunt/regole';
import Dexie, { type EntityTable, type Table } from 'dexie';
import { componiMissioni, type IRepositoryDati, type Risposta, type StatoMissione, type StatoOutbox } from './repository-dati';

interface VoceDati {
  chiave: string;
  valore: unknown;
}

interface VoceOutbox {
  sequenza: number;
  idEvento: string;
  stato: StatoOutbox;
  evento: EventoDiGioco;
  motivo?: string;
}

const chiavi = {
  pacchetto: (id: string) => `pacchetto:${id}`,
  missione: (idItinerario: string, idPoi: string) => `gioco:missione:${idItinerario}:${idPoi}`,
  risposta: (idItinerario: string, idPoi: string, idDomanda: string) => `gioco:risposta:${idItinerario}:${idPoi}:${idDomanda}`,
  classifica: (id: string) => `gioco:classifica:${id}`,
  contributi: (id: string) => `gioco:contributi:${id}`,
  premiVisti: (id: string) => `gioco:premi-visti:${id}`,
  sessione: 'gioco:sessione',
};

/** Unica classe del client che usa IndexedDB, tramite Dexie.js. */
export class RepositoryIndexedDB implements IRepositoryDati {
  private readonly db: Dexie & {
    storeDatiGioco: Table<VoceDati, string>;
    storeOutbox: EntityTable<VoceOutbox, 'sequenza'>;
  };

  constructor(nome = 'herithunt') {
    this.db = new Dexie(nome) as typeof this.db;
    this.db.version(1).stores({ storeDatiGioco: 'chiave', storeOutbox: '++sequenza, &idEvento, stato' });
    // Con più domande per tappa cambiano pacchetti ed eventi. Gli itinerari precedenti sono stati ritirati:
    // si conserva solo l'appartenenza alla squadra.
    this.db.version(2).upgrade(async (transazione) => {
      await transazione.table('storeDatiGioco').where('chiave').notEqual(chiavi.sessione).delete();
      await transazione.table('storeOutbox').clear();
    });
  }

  async salvaPacchetto(pacchetto: PacchettoItinerario) {
    await this.scrivi(chiavi.pacchetto(pacchetto.id), pacchetto);
  }

  getPacchetto(idItinerario: string) {
    return this.leggi<PacchettoItinerario>(chiavi.pacchetto(idItinerario));
  }

  async getPuntiDiInteresse(idItinerario: string) {
    return (await this.getPacchetto(idItinerario))?.puntiDiInteresse ?? [];
  }

  missioniDellItinerario(idItinerario: string) {
    return this.db.transaction('r', this.db.storeDatiGioco, this.db.storeOutbox, async () => {
      const punti = await this.getPuntiDiInteresse(idItinerario);
      const progressi = new Map(
        (await this.db.storeDatiGioco.where('chiave').startsWith('gioco:').toArray()).map((v) => [v.chiave, v.valore]),
      );
      const outbox = (await this.db.storeOutbox.toArray()).filter((v) => v.evento.idItinerario === idItinerario);
      return componiMissioni(punti, (idPoi) => ({
        stato: progressi.get(chiavi.missione(idItinerario, idPoi)) as StatoMissione | undefined,
        risposte: [...progressi]
          .filter(([chiave]) => chiave.startsWith(chiavi.risposta(idItinerario, idPoi, ''))).map(([, valore]) => valore as Risposta),
      }), outbox);
    });
  }

  /** Transactional Outbox: o si salvano risposta, stato ed evento, oppure niente. */
  async salvaRisposta(risposta: Risposta, evento: EventoDiGioco, stato: StatoMissione) {
    const { idItinerario, idPoi, idDomanda } = risposta;
    await this.db.transaction('rw', this.db.storeDatiGioco, this.db.storeOutbox, async () => {
      await this.scrivi(chiavi.risposta(idItinerario, idPoi, idDomanda), risposta);
      await this.scrivi(chiavi.missione(idItinerario, idPoi), stato);
      await this.accoda(evento);
    });
  }

  salvaArrivo(evento: EventoDiGioco) {
    const chiave = chiavi.missione(evento.idItinerario, evento.idPoi);
    return this.db.transaction('rw', this.db.storeDatiGioco, this.db.storeOutbox, async () => {
      if (((await this.leggi<StatoMissione>(chiave)) ?? 'bloccata') !== 'bloccata') return false;
      await this.scrivi(chiave, 'disponibile' satisfies StatoMissione);
      await this.accoda(evento);
      return true;
    });
  }

  async salvaStatoMissione(idItinerario: string, idPoi: string, stato: StatoMissione) {
    await this.scrivi(chiavi.missione(idItinerario, idPoi), stato);
  }

  async getEventiOutbox() {
    return (await this.db.storeOutbox.where('stato').equals('in_attesa').sortBy('sequenza')).map((v) => v.evento);
  }

  async segnaEventiSincronizzati(ids: string[]) {
    await this.db.storeOutbox.where('idEvento').anyOf(ids).modify({ stato: 'confermato' });
  }

  async segnaEventiRifiutati(rifiutati: EventoRifiutato[]) {
    await this.db.transaction('rw', this.db.storeOutbox, async () => {
      for (const { id, motivo } of rifiutati) {
        await this.db.storeOutbox.where('idEvento').equals(id).modify({ stato: 'rifiutato', motivo });
      }
    });
  }

  async eliminaEventiConfermati() {
    await this.db.storeOutbox.where('stato').equals('confermato').delete();
  }

  getSessione() {
    return this.leggi<SessioneGiocatore>(chiavi.sessione);
  }

  async salvaSessione(sessione: SessioneGiocatore) {
    await this.scrivi(chiavi.sessione, sessione);
  }

  async getClassifica(idItinerario: string) {
    return (await this.leggi<VoceClassifica[]>(chiavi.classifica(idItinerario))) ?? [];
  }

  async salvaClassifica(idItinerario: string, classifica: VoceClassifica[]) {
    await this.scrivi(chiavi.classifica(idItinerario), classifica);
  }

  async getContributi(idItinerario: string) {
    return (await this.leggi<ContributoGiocatore[]>(chiavi.contributi(idItinerario))) ?? [];
  }

  async salvaContributi(idItinerario: string, contributi: ContributoGiocatore[]) {
    await this.scrivi(chiavi.contributi(idItinerario), contributi);
  }

  async getPremiVisti(idItinerario: string) {
    return (await this.leggi<string[]>(chiavi.premiVisti(idItinerario))) ?? [];
  }

  async salvaPremiVisti(idItinerario: string, premi: string[]) {
    await this.scrivi(chiavi.premiVisti(idItinerario), premi);
  }

  async esciDallaSquadra() {
    await this.db.transaction('rw', this.db.storeDatiGioco, this.db.storeOutbox, async () => {
      await this.db.storeDatiGioco.where('chiave').startsWith('gioco:').delete();
      await this.db.storeOutbox.clear();
    });
  }

  private async leggi<T>(chiave: string): Promise<T | undefined> {
    return (await this.db.storeDatiGioco.get(chiave))?.valore as T | undefined;
  }

  private async scrivi(chiave: string, valore: unknown) {
    await this.db.storeDatiGioco.put({ chiave, valore });
  }

  private async accoda(evento: EventoDiGioco) {
    await this.db.storeOutbox.add({ idEvento: evento.id, stato: 'in_attesa', evento });
  }
}
