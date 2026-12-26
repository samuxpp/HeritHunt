import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { CONFIGURAZIONE, type Configurazione } from '../condiviso/configurazione.js';
import { DATABASE, type DatabaseRelazionale } from '../condiviso/database.js';
import { AdattatoreDatabaseUtenti, ARCHIVIO_UTENTI } from './archivio-utenti.js';
import { AutenticazioneController } from './autenticazione.controller.js';
import { GuardiaRuoli } from './guardia-ruoli.js';
import { ServizioAutenticazione } from './servizio-autenticazione.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [CONFIGURAZIONE],
      useFactory: (config: Configurazione) => ({ secret: config.segretoJwt }),
    }),
  ],
  controllers: [AutenticazioneController],
  providers: [
    { provide: ARCHIVIO_UTENTI, inject: [DATABASE], useFactory: (db: DatabaseRelazionale) => new AdattatoreDatabaseUtenti(db) },
    ServizioAutenticazione,
    { provide: APP_GUARD, useClass: GuardiaRuoli },
  ],
  exports: [ServizioAutenticazione],
})
export class AutenticazioneModule {}
