import { ConflictException, Inject, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { MappaItinerario, PacchettoItinerario, PuntoDiInteresse } from '@herithunt/regole';
import distance from '@turf/distance';
import { ARCHIVIO_CONTENUTI, type IArchivioContenuti } from './archivio-contenuti.js';
import { type IPubblicatorePacchetti, PUBBLICATORE } from './pubblicatore.js';

/** Notificato agli altri moduli dopo una pubblicazione: i punteggi vanno ricalcolati. */
export const CONTENUTI_PUBBLICATI = 'contenuti.pubblicati';

/** Area coperta dalle tile generate da scripts/genera-tile.mjs. */
export const MAPPA_BARI: MappaItinerario = {
  urlTile: '/tile/bari/{z}/{x}/{y}.pbf',
  zoomMin: 14,
  zoomMax: 16,
  limiti: { sud: 41.106, ovest: 16.838, nord: 41.141, est: 16.902 },
};

const creaSlug = (testo: string) =>
  testo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

@Injectable()
export class ServizioContenuti {
  /** Ultimi pacchetti letti: ogni sincronizzazione ne ha bisogno e cambiano solo con una pubblicazione. */
  private readonly inMemoria = new Map<string, Promise<PacchettoItinerario | undefined>>();

  constructor(
    @Inject(ARCHIVIO_CONTENUTI) private readonly archivio: IArchivioContenuti,
    @Inject(PUBBLICATORE) private readonly pubblicatore: IPubblicatorePacchetti,
    @Inject(EventEmitter2) private readonly eventi: EventEmitter2,
  ) {}

  elencaItinerari() {
    return this.archivio.elencaItinerari();
  }

  async dettaglio(id: string) {
    const itinerario = await this.archivio.trovaItinerario(id);
    if (!itinerario) throw new NotFoundException('Itinerario inesistente');
    return { ...itinerario, puntiDiInteresse: await this.archivio.puntiDellItinerario(id) };
  }

  async creaItinerario(titolo: string, descrizione: string) {
    const id = creaSlug(titolo);
    const creato = await this.archivio.creaItinerario({ id, titolo, descrizione, mappa: MAPPA_BARI, versione: 0 });
    if (!creato) throw new ConflictException('Esiste già un itinerario con questo titolo');
    return { id };
  }

  async creaPunto(idItinerario: string, dati: Omit<PuntoDiInteresse, 'id'>) {
    await this.dettaglio(idItinerario);
    const id = `${creaSlug(dati.nome)}-${Date.now().toString(36)}`;
    await this.archivio.salvaPunto(idItinerario, { ...dati, id });
    return { id };
  }

  async aggiornaPunto(idItinerario: string, id: string, dati: Omit<PuntoDiInteresse, 'id'>) {
    const { puntiDiInteresse } = await this.dettaglio(idItinerario);
    if (!puntiDiInteresse.some((p) => p.id === id)) throw new NotFoundException('Punto di interesse inesistente');
    await this.archivio.salvaPunto(idItinerario, { ...dati, id });
  }

  /** Congela la bozza in una nuova versione e la distribuisce come file statico (flusso 4). */
  async pubblica(id: string): Promise<{ versione: number }> {
    const { titolo, descrizione, mappa, puntiDiInteresse } = await this.dettaglio(id);
    this.verificaPubblicabile(puntiDiInteresse, mappa);
    const pacchetto: PacchettoItinerario = {
      id, titolo, descrizione, mappa, puntiDiInteresse,
      versione: await this.archivio.incrementaVersione(id),
      pubblicatoIl: new Date().toISOString(),
    };
    await this.archivio.salvaPacchetto(pacchetto);
    this.inMemoria.delete(id);
    await this.pubblicatore.pubblica(pacchetto, await this.archivio.indicePubblicati());
    await this.eventi.emitAsync(CONTENUTI_PUBBLICATI, id);
    return { versione: pacchetto.versione };
  }

  /** All'avvio riscrive i file statici dal database: il volume può essere vuoto o contenere itinerari ritirati. */
  async ripristinaFileStatici(): Promise<void> {
    await this.pubblicatore.svuota();
    const indice = await this.archivio.indicePubblicati();
    for (const { id } of indice) {
      const pacchetto = await this.archivio.ultimoPacchetto(id);
      if (pacchetto) await this.pubblicatore.pubblica(pacchetto, indice);
    }
  }

  salvaImmagine(contenuto: Buffer, estensione: string) {
    return this.pubblicatore.salvaImmagine(contenuto, estensione);
  }

  async ultimoPacchetto(idItinerario: string): Promise<PacchettoItinerario | undefined> {
    const lettura = this.inMemoria.get(idItinerario) ?? this.archivio.ultimoPacchetto(idItinerario);
    this.inMemoria.set(idItinerario, lettura);
    // Itinerari inesistenti e letture fallite non restano in memoria.
    const dimentica = () => { if (this.inMemoria.get(idItinerario) === lettura) this.inMemoria.delete(idItinerario); };
    const pacchetto = await lettura.catch((errore: unknown) => { dimentica(); throw errore; });
    if (!pacchetto) dimentica();
    return pacchetto;
  }

  private verificaPubblicabile(punti: PuntoDiInteresse[], { limiti }: MappaItinerario) {
    const attivi = punti.filter((p) => p.attivo);
    if (attivi.length === 0) throw new UnprocessableEntityException('Serve almeno un punto di interesse attivo');
    for (const [i, a] of attivi.entries()) {
      const { lat, lng } = a.geofence;
      if (lat < limiti.sud || lat > limiti.nord || lng < limiti.ovest || lng > limiti.est) {
        throw new UnprocessableEntityException(`«${a.nome}» è fuori dall'area della mappa offline`);
      }
      // Due geofence sovrapposte renderebbero ambiguo lo sblocco (scenario S3).
      for (const b of attivi.slice(i + 1)) {
        const metri = distance([lng, lat], [b.geofence.lng, b.geofence.lat], { units: 'meters' });
        if (metri < a.geofence.raggioMetri + b.geofence.raggioMetri) {
          throw new UnprocessableEntityException(`Le geofence di «${a.nome}» e «${b.nome}» si sovrappongono (${Math.round(metri)} m)`);
        }
      }
    }
  }
}
