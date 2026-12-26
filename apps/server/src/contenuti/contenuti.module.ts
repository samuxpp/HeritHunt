import { Module } from '@nestjs/common';
import { CONFIGURAZIONE, type Configurazione } from '../condiviso/configurazione.js';
import { DATABASE, type DatabaseRelazionale } from '../condiviso/database.js';
import { AdattatoreDatabaseContenuti, ARCHIVIO_CONTENUTI } from './archivio-contenuti.js';
import { ContenutiController } from './contenuti.controller.js';
import { PubblicatoreFileStatici, PUBBLICATORE } from './pubblicatore.js';
import { ServizioContenuti } from './servizio-contenuti.js';

@Module({
  controllers: [ContenutiController],
  providers: [
    { provide: ARCHIVIO_CONTENUTI, inject: [DATABASE], useFactory: (db: DatabaseRelazionale) => new AdattatoreDatabaseContenuti(db) },
    { provide: PUBBLICATORE, inject: [CONFIGURAZIONE], useFactory: (c: Configurazione) => new PubblicatoreFileStatici(c.cartellaContenuti) },
    ServizioContenuti,
  ],
  exports: [ServizioContenuti, ARCHIVIO_CONTENUTI],
})
export class ContenutiModule {}
