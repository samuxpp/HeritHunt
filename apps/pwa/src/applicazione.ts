import type { PacchettoItinerario, PuntoDiInteresse, SessioneGiocatore } from '@herithunt/regole';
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
  private simulazione?: StrategiaSimulazione;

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

  /** Prima toglie il nickname dal server, poi cancella ciò che è sul telefono. Serve la rete. */
  async cancellaDatiPersonali(): Promise<void> {
    const sessione = await this.repository.getSessione();
    if (sessione) await apiSquadre.cancellaDatiPersonali(sessione.token);
    await this.esciDallaSquadra();
  }

  /** Riparte sempre dalla prima lettura del percorso. */
  avviaGiro(): void {
    this.simulazione = new StrategiaSimulazione('/tracce/bari.json');
    this.posizione.usaSimulazione(this.simulazione);
    this.interfaccia.imposta({ giro: 'attivo', posizione: undefined, errorePosizione: undefined, obiettivo: undefined, arrivo: undefined });
  }

  /** Porta il giro simulato alla tappa indicata, senza aspettare la camminata. */
  async saltaAllaTappa({ id, geofence }: PuntoDiInteresse): Promise<void> {
    await this.simulazione?.vaiVicino(geofence);
    this.interfaccia.imposta({ giro: 'attivo', obiettivo: id, arrivo: undefined });
  }

  /** Si torna alla posizione vera. */
  fermaGiro(): void {
    this.simulazione = undefined;
    this.posizione.usaGps();
    this.interfaccia.imposta({ giro: 'spento', posizione: undefined, errorePosizione: undefined, arrivo: undefined });
  }

  /** Riapre l'ultimo itinerario usato: è già sul telefono, quindi basta anche senza rete. */
  async riprendiItinerario(): Promise<boolean> {
    const ultimo = localStorage.getItem(CHIAVE_ITINERARIO);
    return Boolean(ultimo) && this.apriItinerario(ultimo!);
  }

  /** Torna all'elenco degli itinerari; squadra e progressi restano salvati. */
  cambiaItinerario(): void {
    this.fermaGiro();
    this.idItinerario = '';
    this.interfaccia.imposta({ pacchetto: undefined, obiettivo: undefined });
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

  /** Punti della squadra e di ogni componente; senza rete restano visibili gli ultimi ricevuti. */
  async aggiornaSquadra(): Promise<void> {
    const { idItinerario } = this;
    const sessione = await this.repository.getSessione();
    if (!sessione) return;
    this.interfaccia.imposta({ contributi: await this.repository.getContributi(idItinerario) });
    const [contributi] = await Promise.all([
      apiSquadre.contributi(sessione.token, idItinerario).catch(() => undefined), this.aggiornaClassifica(),
    ]);
    if (!contributi) return;
    await this.repository.salvaContributi(idItinerario, contributi);
    this.interfaccia.imposta({ contributi });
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
