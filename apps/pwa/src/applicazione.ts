import type { PacchettoItinerario, SessioneGiocatore } from '@herithunt/regole';
import { BusEventi, type EventoBus } from './logica/bus-eventi';
import { CodaEventi } from './logica/coda-eventi';
import { LogicaDiGioco } from './logica/logica-di-gioco';
import { RepositoryIndexedDB } from './persistenza/repository-indexeddb';
import { InterfacciaUtente } from './presentazione/interfaccia-utente';
import { apiSquadre } from './servizi/api-squadre';
import { GestoreContenuti } from './servizi/gestore-contenuti';
import { GestoreSync, TrasportoHttp } from './servizi/gestore-sync';
import { MotoreGeofencing } from './servizi/motore-geofencing';
import { ServizioPosizione } from './servizi/servizio-posizione';
import { StrategiaAvvicinamento, StrategiaEsplorazione, StrategiaSimulazione } from './servizi/strategie-gps';

const CHIAVE_ITINERARIO = 'herithunt.itinerario';
/** Anche chi non produce eventi riceve i contenuti aggiornati entro 15 minuti (RNF-11). */
const SYNC_PERIODICA_MS = 10 * 60_000;

/** Crea i componenti, inietta le dipendenze e li collega al browser. */
export class Applicazione {
  readonly simulazioneAmmessa = import.meta.env.VITE_SIMULAZIONE !== 'false';
  readonly contenuti: GestoreContenuti;
  readonly interfaccia: InterfacciaUtente;
  readonly logica: LogicaDiGioco;
  readonly posizione: ServizioPosizione;

  private readonly repository = new RepositoryIndexedDB();
  private readonly bus = new BusEventi();
  private readonly motore: MotoreGeofencing;
  private readonly sync: GestoreSync;
  private idItinerario = '';

  constructor() {
    const itinerarioCorrente = () => this.idItinerario;
    this.contenuti = new GestoreContenuti(this.repository);
    this.logica = new LogicaDiGioco(this.repository, this.bus);
    new CodaEventi(this.repository, this.bus, itinerarioCorrente);
    this.interfaccia = new InterfacciaUtente(this.logica, this.repository, this.bus);
    this.sync = new GestoreSync(this.repository, new TrasportoHttp(), this.bus, itinerarioCorrente);

    const esplorazione = new StrategiaEsplorazione();
    this.motore = new MotoreGeofencing(this.bus, esplorazione);
    this.posizione = new ServizioPosizione(this.motore, this.bus, esplorazione, new StrategiaAvvicinamento());
    this.bus.addObserver({ notify: (evento) => this.reagisci(evento) });
  }

  async avvia(): Promise<void> {
    window.addEventListener('online', () => this.sincronizza());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.sincronizza(); });
    setInterval(() => { if (!document.hidden) this.sincronizza(); }, SYNC_PERIODICA_MS);
    navigator.serviceWorker?.addEventListener('message', (m) => { if (m.data === 'OUTBOX_SVUOTATA') void this.ricarica(); });

    await this.repository.eliminaEventiConfermati();
    this.interfaccia.imposta({ sessione: await this.repository.getSessione() });
    const richiesto = new URLSearchParams(location.search).get('itinerario') ?? localStorage.getItem(CHIAVE_ITINERARIO);
    if (richiesto) await this.apriItinerario(richiesto);
    this.interfaccia.imposta({ pronto: true });
  }

  async apriItinerario(id: string): Promise<boolean> {
    const pacchetto = await this.contenuti.apri(id);
    if (!pacchetto) return false;
    localStorage.setItem(CHIAVE_ITINERARIO, id);
    this.idItinerario = id;
    await this.usaPacchetto(pacchetto);
    this.sincronizza();
    void this.contenuti
      .scaricaPerOffline(pacchetto, (mappaOffline) => this.interfaccia.imposta({ mappaOffline }))
      .then((riuscito) => this.interfaccia.imposta({ mappaOffline: riuscito ? 'pronta' : 'non-disponibile' }));
    return true;
  }

  async entraInSquadra(sessione: SessioneGiocatore): Promise<void> {
    await this.repository.salvaSessione(sessione);
    this.interfaccia.imposta({ sessione });
    this.sincronizza();
  }

  async esciDallaSquadra(): Promise<void> {
    await this.repository.esciDallaSquadra();
    location.assign('/');
  }

  usaSimulazione(): void {
    this.posizione.usaSimulazione(new StrategiaSimulazione('/tracce/roma-centro.json'));
  }

  /** Lato query del CQRS; senza rete resta visibile l'ultima classifica ricevuta. */
  async aggiornaClassifica(): Promise<void> {
    const sessione = await this.repository.getSessione();
    if (!sessione) return;
    const classifica = await apiSquadre.classifica(this.idItinerario, sessione.idSquadra).catch(() => undefined);
    if (!classifica) return;
    await this.repository.salvaClassifica(this.idItinerario, classifica);
    await this.interfaccia.aggiornaPunteggio();
  }

  sincronizza(): void {
    if (this.idItinerario) this.sync.riprovaSubito();
  }

  private async usaPacchetto(pacchetto: PacchettoItinerario): Promise<void> {
    this.interfaccia.imposta({ pacchetto });
    this.motore.setPunti(pacchetto.puntiDiInteresse.filter((p) => p.attivo));
    await this.logica.caricaMissioni(pacchetto.id);
  }

  private async ricarica(): Promise<void> {
    if (this.idItinerario) await this.logica.caricaMissioni(this.idItinerario);
  }

  private async reagisci(evento: EventoBus): Promise<void> {
    if (evento.tipo === 'EVENTO_ACCODATO') {
      const registrazione = await navigator.serviceWorker?.getRegistration();
      const backgroundSync = (registrazione as { sync?: { register(tag: string): Promise<void> } } | undefined)?.sync;
      await backgroundSync?.register('outbox').catch(() => undefined);
    } else if (evento.tipo === 'DATI_SERVER_RICEVUTI' && evento.idItinerario === this.idItinerario) {
      const nuovo = await this.contenuti.aggiorna(evento.idItinerario, evento.versioneContenuti);
      if (nuovo) await this.usaPacchetto(nuovo);
    }
  }
}
