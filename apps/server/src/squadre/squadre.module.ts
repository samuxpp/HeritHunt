import { Module } from '@nestjs/common';
import { AutenticazioneModule } from '../autenticazione/autenticazione.module.js';
import { DATABASE, type DatabaseRelazionale } from '../condiviso/database.js';
import { SyncModule } from '../sync/sync.module.js';
import { AdattatoreDatabaseSquadre, ARCHIVIO_SQUADRE } from './archivio-squadre.js';
import { ServizioSquadre } from './servizio-squadre.js';
import { SquadreController } from './squadre.controller.js';

@Module({
  imports: [AutenticazioneModule, SyncModule],
  controllers: [SquadreController],
  providers: [
    { provide: ARCHIVIO_SQUADRE, inject: [DATABASE], useFactory: (db: DatabaseRelazionale) => new AdattatoreDatabaseSquadre(db) },
    ServizioSquadre,
  ],
  exports: [ServizioSquadre],
})
export class SquadreModule {}
