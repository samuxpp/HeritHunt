import type { EventoDiGioco, RispostaSync } from '@herithunt/regole';
import type { EventoBus, IObservable, IObserver } from '../logica/bus-eventi';
import type { IRepositoryDati } from '../persistenza/repository-dati';

const ATTESA_INIZIALE_MS = 2_000;
const ATTESA_MASSIMA_MS = 5 * 60_000;
const EVENTI_PER_INVIO = 100;

/** 2, 4, 8… secondi fino a 5 minuti, con una variazione casuale (jitter) fino al 20%. */
export function calcolaAttesa(tentativo: number, casuale = Math.random()): number {
  return Math.min(ATTESA_INIZIALE_MS * 2 ** tentativo, ATTESA_MASSIMA_MS) * (1 - 0.2 * casuale);
}

export class SessioneScaduta extends Error {}

export interface ITrasportoSync {
  invia(token: string, idItinerario: string, eventi: EventoDiGioco[]): Promise<RispostaSync>;
}

export class TrasportoHttp implements ITrasportoSync {
  async invia(token: string, idItinerario: string, eventi: EventoDiGioco[]): Promise<RispostaSync> {
    const risposta = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ idItinerario, eventi }),
      signal: AbortSignal.timeout(10_000),
    });
    if (risposta.status === 401) throw new SessioneScaduta();
    if (!risposta.ok) throw new Error(`Sincronizzazione fallita: HTTP ${risposta.status}`);
    return risposta.json();
  }
}

/** Svuota l'outbox verso il server. È l'unico componente del gioco che usa la rete. */
export class GestoreSync implements IObserver {
  private inCorso?: Promise<boolean>;
  private timer?: ReturnType<typeof setTimeout>;
  private tentativo = 0;
  private ripeti = false;

  constructor(
    private readonly repository: IRepositoryDati,
    private readonly trasporto: ITrasportoSync,
    private readonly bus: IObservable,
    private readonly idItinerario: () => string,
    /** Nel Service Worker i nuovi tentativi li programma il browser (Background Sync). */
    private readonly riprovaDaSolo = true,
  ) {
    bus.addObserver(this);
  }

  notify(evento: EventoBus): void {
    // Un nuovo evento non interrompe un'attesa di backoff già in corso.
    if (evento.tipo === 'EVENTO_ACCODATO' && this.timer === undefined) void this.sincronizzaEventiOutbox();
  }

  /** Rete tornata o app di nuovo in primo piano: l'attesa si interrompe e si riprova subito. */
  riprovaSubito(): void {
    this.tentativo = 0;
    void this.sincronizzaEventiOutbox();
  }

  /** Restituisce true se l'outbox è stata svuotata. Le chiamate contemporanee condividono lo stesso invio. */
  sincronizzaEventiOutbox(): Promise<boolean> {
    if (this.inCorso) {
      this.ripeti = true;
      return this.inCorso;
    }
    clearTimeout(this.timer);
    this.timer = undefined;
    this.inCorso = this.esegui().finally(() => {
      this.inCorso = undefined;
      if (this.ripeti && this.timer === undefined) void this.sincronizzaEventiOutbox();
      this.ripeti = false;
    });
    return this.inCorso;
  }

  private async esegui(): Promise<boolean> {
    const sessione = await this.repository.getSessione();
    if (!sessione) return true;
    this.bus.publish({ tipo: 'STATO_SYNC', stato: 'in-corso' });
    try {
      let inAttesa = await this.repository.getEventiOutbox();
      // Anche con l'outbox vuota si fa un invio: porta la classifica e la versione dei contenuti.
      do {
        const idItinerario = inAttesa[0]?.idItinerario ?? this.idItinerario();
        const eventi = inAttesa.filter((e) => e.idItinerario === idItinerario).slice(0, EVENTI_PER_INVIO);
        const risposta = await this.trasporto.invia(sessione.token, idItinerario, eventi);
        await this.applica(idItinerario, eventi, risposta);
        const rimasti = await this.repository.getEventiOutbox();
        if (eventi.length > 0 && rimasti.some((e) => e.id === eventi[0].id)) throw new Error('Evento non confermato dal server');
        inAttesa = rimasti;
      } while (inAttesa.length > 0);
      this.tentativo = 0;
      this.bus.publish({ tipo: 'STATO_SYNC', stato: 'inattivo' });
      return true;
    } catch (errore) {
      if (errore instanceof SessioneScaduta) {
        this.bus.publish({ tipo: 'STATO_SYNC', stato: 'sessione-scaduta' });
        return false;
      }
      if (this.riprovaDaSolo) this.timer = setTimeout(() => void this.sincronizzaEventiOutbox(), calcolaAttesa(this.tentativo++));
      this.bus.publish({ tipo: 'STATO_SYNC', stato: 'in-attesa' });
      return false;
    }
  }

  /** Gli eventi si segnano come confermati solo dopo la risposta del server, mai prima. */
  private async applica(idItinerario: string, inviati: EventoDiGioco[], risposta: RispostaSync): Promise<void> {
    await this.repository.segnaEventiSincronizzati(risposta.confermati);
    await this.repository.segnaEventiRifiutati(risposta.rifiutati);
    await this.repository.salvaClassifica(idItinerario, risposta.classifica);
    this.bus.publish({
      tipo: 'ESITO_SYNC',
      confermati: inviati.filter((e) => risposta.confermati.includes(e.id)),
      rifiutati: inviati.filter((e) => risposta.rifiutati.some((r) => r.id === e.id)),
    });
    this.bus.publish({ tipo: 'DATI_SERVER_RICEVUTI', idItinerario, versioneContenuti: risposta.versioneContenuti });
  }
}
