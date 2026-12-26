import { Body, Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { PipeZod } from '../condiviso/validazione.js';
import { ARCHIVIO_CLASSIFICHE, type IArchivioClassifiche } from '../sync/dominio/porte.js';
import { ServizioSquadre } from './servizio-squadre.js';

const nome = z.string().trim().min(2).max(30);
const schemaCreazione = z.object({ nomeSquadra: nome, nickname: nome });
const schemaIngresso = z.object({ codiceInvito: z.string().trim().length(6), nickname: nome });

@Controller()
export class SquadreController {
  constructor(
    @Inject(ServizioSquadre) private readonly squadre: ServizioSquadre,
    @Inject(ARCHIVIO_CLASSIFICHE) private readonly classifiche: IArchivioClassifiche,
  ) {}

  @Post('squadre')
  crea(@Body(new PipeZod(schemaCreazione)) dati: z.infer<typeof schemaCreazione>) {
    return this.squadre.crea(dati.nomeSquadra, dati.nickname);
  }

  @Post('squadre/ingresso')
  entra(@Body(new PipeZod(schemaIngresso)) dati: z.infer<typeof schemaIngresso>) {
    return this.squadre.entra(dati.codiceInvito, dati.nickname);
  }

  /** Lato query del CQRS: legge solo la proiezione, mai il registro eventi. */
  @Get('classifiche/:idItinerario')
  classifica(
    @Param('idItinerario') idItinerario: string,
    @Query('squadra', new PipeZod(z.uuid().optional())) idSquadra?: string,
  ) {
    return this.classifiche.getClassifica(idItinerario, idSquadra);
  }
}
