import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import type { EventoDiGioco } from '@herithunt/regole';
import { ServizioAutenticazione } from '../autenticazione/servizio-autenticazione.js';
import { CONFIGURAZIONE, type Configurazione } from '../condiviso/configurazione.js';
import { ARCHIVIO_CONTENUTI, type IArchivioContenuti } from '../contenuti/archivio-contenuti.js';
import { MAPPA_BARI, ServizioContenuti } from '../contenuti/servizio-contenuti.js';
import { ServizioSquadre } from '../squadre/servizio-squadre.js';
import { type IPortaSync, PORTA_SYNC } from '../sync/dominio/porte.js';
import { DESCRIZIONE_DEMO, ID_ITINERARIO_DEMO, PUNTI_DEMO, TITOLO_DEMO } from './itinerario-demo.js';

/** Al primo avvio carica itinerario, account e squadre dimostrative; poi ripristina solo i file statici. */
@Injectable()
export class DatiDemoService implements OnApplicationBootstrap {
  private readonly logger = new Logger('DatiDemo');

  constructor(
    @Inject(CONFIGURAZIONE) private readonly config: Configurazione,
    @Inject(ARCHIVIO_CONTENUTI) private readonly archivio: IArchivioContenuti,
    @Inject(ServizioContenuti) private readonly contenuti: ServizioContenuti,
    @Inject(ServizioAutenticazione) private readonly autenticazione: ServizioAutenticazione,
    @Inject(ServizioSquadre) private readonly squadre: ServizioSquadre,
    @Inject(PORTA_SYNC) private readonly portaSync: IPortaSync,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.contenuti.ripristinaFileStatici();
    if (!this.config.datiDemo || (await this.archivio.trovaItinerario(ID_ITINERARIO_DEMO))) return;

    // Su un database già in uso gli account ci sono: si aggiunge solo l'itinerario.
    if ((await this.autenticazione.elencaUtenti()).length === 0) {
      if (this.config.passwordDemo.length < 10) throw new Error('PASSWORD_DEMO deve avere almeno 10 caratteri');
      await this.autenticazione.creaUtente('admin@herithunt.local', this.config.passwordDemo, 'amministratore');
      await this.autenticazione.creaUtente('curatore@herithunt.local', this.config.passwordDemo, 'curatore');
    }

    await this.archivio.creaItinerario({
      id: ID_ITINERARIO_DEMO, titolo: TITOLO_DEMO, descrizione: DESCRIZIONE_DEMO, mappa: MAPPA_BARI, versione: 0,
    });
    for (const punto of PUNTI_DEMO) await this.archivio.salvaPunto(ID_ITINERARIO_DEMO, punto);
    await this.contenuti.pubblica(ID_ITINERARIO_DEMO);

    await this.giocaPartita('I Sessantadue', 'BARI22', 8, 7);
    await this.giocaPartita('Lupi di Bari Vecchia', 'BARI33', 5, 5);
    await this.giocaPartita('Panzerotto Club', 'BARI44', 3, 1);
    this.logger.log('Dati dimostrativi caricati');
  }

  /**
   * Anche le squadre demo passano dal registro eventi: nessun punteggio è scritto a mano.
   * Nelle prime tappe rispondono sempre bene, nelle altre sbagliano una domanda.
   */
  private async giocaPartita(nome: string, codice: string, tappe: number, perfette: number): Promise<void> {
    const { idGiocatore, idSquadra } = await this.squadre.crea(nome, 'demo', codice);
    const inizio = Date.now() - 4 * 60 * 60_000;
    const eventi = PUNTI_DEMO.slice(0, tappe).flatMap((poi, i): EventoDiGioco[] => {
      const base = { idGiocatore, idSquadra, idItinerario: ID_ITINERARIO_DEMO, idPoi: poi.id };
      const orario = (minuti: number) => new Date(inizio + (i * 15 + minuti) * 60_000).toISOString();
      return [
        { ...base, id: randomUUID(), tipo: 'POI_RAGGIUNTO', orario: orario(0) },
        ...poi.domande.map((domanda, n): EventoDiGioco => {
          const sbagliata = domanda.opzioni.find((o) => o.id !== domanda.idOpzioneCorretta)!.id;
          return {
            ...base, id: randomUUID(), tipo: 'RISPOSTA_DATA', orario: orario(n + 2), idDomanda: domanda.id,
            idOpzione: i < perfette || n > 0 ? domanda.idOpzioneCorretta : sbagliata,
          };
        }),
      ];
    });
    await this.portaSync.sincronizzaEventi({ idGiocatore, idSquadra }, eventi);
  }
}
