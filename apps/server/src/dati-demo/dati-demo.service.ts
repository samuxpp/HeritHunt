import { randomUUID } from 'node:crypto';
import { cp } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import type { EventoDiGioco } from '@herithunt/regole';
import { ServizioAutenticazione } from '../autenticazione/servizio-autenticazione.js';
import { CONFIGURAZIONE, type Configurazione } from '../condiviso/configurazione.js';
import { ARCHIVIO_CONTENUTI, type IArchivioContenuti } from '../contenuti/archivio-contenuti.js';
import { MAPPA_ROMA_CENTRO, ServizioContenuti } from '../contenuti/servizio-contenuti.js';
import { ServizioSquadre } from '../squadre/servizio-squadre.js';
import { type IPortaSync, PORTA_SYNC } from '../sync/dominio/porte.js';
import { DESCRIZIONE_DEMO, ID_ITINERARIO_DEMO, PUNTI_DEMO, TITOLO_DEMO } from './itinerario-demo.js';

const IMMAGINI = fileURLToPath(new URL('../../seed/immagini/', import.meta.url));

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
    if (this.config.datiDemo) await cp(IMMAGINI, join(this.config.cartellaContenuti, 'immagini'), { recursive: true });
    await this.contenuti.ripristinaFileStatici();
    if (!this.config.datiDemo || (await this.archivio.trovaItinerario(ID_ITINERARIO_DEMO))) return;

    if (this.config.passwordDemo.length < 10) throw new Error('PASSWORD_DEMO deve avere almeno 10 caratteri');
    await this.autenticazione.creaUtente('admin@herithunt.local', this.config.passwordDemo, 'amministratore');
    await this.autenticazione.creaUtente('curatore@herithunt.local', this.config.passwordDemo, 'curatore');

    await this.archivio.creaItinerario({
      id: ID_ITINERARIO_DEMO, titolo: TITOLO_DEMO, descrizione: DESCRIZIONE_DEMO, mappa: MAPPA_ROMA_CENTRO, versione: 0,
    });
    for (const punto of PUNTI_DEMO) await this.archivio.salvaPunto(ID_ITINERARIO_DEMO, punto);
    await this.contenuti.pubblica(ID_ITINERARIO_DEMO);

    await this.giocaPartita('Gli Esploratori', 'DEMO22', 4, 3);
    await this.giocaPartita('Passo Romano', 'DEMO33', 3, 3);
    await this.giocaPartita('I Sampietrini', 'DEMO44', 2, 1);
    this.logger.log('Dati dimostrativi caricati');
  }

  /** Anche le squadre demo passano dal registro eventi: nessun punteggio è scritto a mano. */
  private async giocaPartita(nome: string, codice: string, tappe: number, corrette: number): Promise<void> {
    const { idGiocatore, idSquadra } = await this.squadre.crea(nome, 'demo', codice);
    const inizio = Date.now() - 3 * 60 * 60_000;
    const eventi = PUNTI_DEMO.slice(0, tappe).flatMap((poi, i): EventoDiGioco[] => {
      const base = { idGiocatore, idSquadra, idItinerario: ID_ITINERARIO_DEMO, idPoi: poi.id };
      const sbagliata = poi.quiz.opzioni.find((o) => o.id !== poi.quiz.idOpzioneCorretta)!.id;
      const orario = (minuti: number) => new Date(inizio + (i * 15 + minuti) * 60_000).toISOString();
      return [
        { ...base, id: randomUUID(), tipo: 'POI_RAGGIUNTO', orario: orario(0) },
        {
          ...base, id: randomUUID(), tipo: 'RISPOSTA_DATA', orario: orario(4),
          idOpzione: i < corrette ? poi.quiz.idOpzioneCorretta : sbagliata,
        },
      ];
    });
    await this.portaSync.sincronizzaEventi({ idGiocatore, idSquadra }, eventi);
  }
}
