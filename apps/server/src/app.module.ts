import { Controller, Get, Inject, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AutenticazioneModule } from './autenticazione/autenticazione.module.js';
import { CondivisoModule } from './condiviso/condiviso.module.js';
import { DATABASE, type DatabaseRelazionale } from './condiviso/database.js';
import { ContenutiModule } from './contenuti/contenuti.module.js';
import { DatiDemoService } from './dati-demo/dati-demo.service.js';
import { SquadreModule } from './squadre/squadre.module.js';
import { SyncModule } from './sync/sync.module.js';

@Controller('salute')
class SaluteController {
  constructor(@Inject(DATABASE) private readonly db: DatabaseRelazionale) {}

  @Get()
  async verifica() {
    await this.db.eseguiQuery('SELECT 1');
    return { stato: 'ok' };
  }
}

/** Monolite modulare: quattro moduli con confini espliciti (figura 5.1). */
@Module({
  imports: [EventEmitterModule.forRoot(), CondivisoModule, AutenticazioneModule, ContenutiModule, SyncModule, SquadreModule],
  controllers: [SaluteController],
  providers: [DatiDemoService],
})
export class AppModule {}
