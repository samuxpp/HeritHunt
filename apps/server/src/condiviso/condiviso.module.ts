import { Global, Module } from '@nestjs/common';
import { CONFIGURAZIONE, leggiConfigurazione, type Configurazione } from './configurazione.js';
import { applicaMigrazioni, DATABASE, DatabasePostgres } from './database.js';

@Global()
@Module({
  providers: [
    { provide: CONFIGURAZIONE, useFactory: leggiConfigurazione },
    {
      provide: DATABASE,
      inject: [CONFIGURAZIONE],
      useFactory: async (config: Configurazione) => {
        const db = new DatabasePostgres(config.databaseUrl);
        await applicaMigrazioni(db);
        return db;
      },
    },
  ],
  exports: [CONFIGURAZIONE, DATABASE],
})
export class CondivisoModule {}
