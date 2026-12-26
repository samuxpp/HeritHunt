import { Inject, Injectable, Module } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DATABASE, type DatabaseRelazionale } from '../condiviso/database.js';
import { ContenutiModule } from '../contenuti/contenuti.module.js';
import { CONTENUTI_PUBBLICATI, ServizioContenuti } from '../contenuti/servizio-contenuti.js';
import { AdattatoreDatabaseClassifiche } from './adattatori/adattatore-database-classifiche.js';
import { AdattatoreDatabaseEventi } from './adattatori/adattatore-database-eventi.js';
import { RestSyncAdapter } from './adattatori/rest-sync-adapter.js';
import { NucleoDominioSync } from './dominio/nucleo-dominio-sync.js';
import { ARCHIVIO_CLASSIFICHE, type IArchivioClassifiche, type IPortaSync, PORTA_SYNC } from './dominio/porte.js';

/** Se la soluzione di un quiz viene corretta, i punteggi si ricalcolano dal registro. */
@Injectable()
class RicalcoloDopoPubblicazione {
  constructor(@Inject(PORTA_SYNC) private readonly portaSync: IPortaSync) {}

  @OnEvent(CONTENUTI_PUBBLICATI)
  ricalcola(idItinerario: string) {
    return this.portaSync.ricalcolaItinerario(idItinerario);
  }
}

@Module({
  imports: [ContenutiModule],
  controllers: [RestSyncAdapter],
  providers: [
    {
      provide: ARCHIVIO_CLASSIFICHE,
      inject: [DATABASE],
      useFactory: (db: DatabaseRelazionale) => new AdattatoreDatabaseClassifiche(db),
    },
    {
      // Il nucleo non conosce NestJS: viene composto qui con i suoi adattatori.
      provide: PORTA_SYNC,
      inject: [DATABASE, ARCHIVIO_CLASSIFICHE, ServizioContenuti],
      useFactory: (db: DatabaseRelazionale, classifiche: IArchivioClassifiche, contenuti: ServizioContenuti) =>
        new NucleoDominioSync(new AdattatoreDatabaseEventi(db), classifiche, {
          puntiDiInteresse: async (id) => (await contenuti.ultimoPacchetto(id))?.puntiDiInteresse,
        }),
    },
    RicalcoloDopoPubblicazione,
  ],
  exports: [PORTA_SYNC, ARCHIVIO_CLASSIFICHE],
})
export class SyncModule {}
