import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { IdentitaCorrente, Ruoli } from '../autenticazione/guardia-ruoli.js';
import { PipeZod } from '../condiviso/validazione.js';
import { ARCHIVIO_CLASSIFICHE, type IArchivioClassifiche, type IdentitaGiocatore } from '../sync/dominio/porte.js';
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

  /** Diritto alla cancellazione (GDPR, art. 17): riguarda solo chi fa la richiesta. */
  @Delete('squadre/giocatore')
  @HttpCode(204)
  @Ruoli('giocatore')
  cancellaDatiPersonali(@IdentitaCorrente() giocatore: IdentitaGiocatore): Promise<void> {
    return this.squadre.anonimizzaGiocatore(giocatore.idGiocatore);
  }

  /** La squadra viene dal token, non dall'indirizzo: i nickname li vedono solo i compagni. */
  @Get('squadre/contributi/:idItinerario')
  @Ruoli('giocatore')
  contributi(@IdentitaCorrente() giocatore: IdentitaGiocatore, @Param('idItinerario') idItinerario: string) {
    return this.classifiche.getContributi(idItinerario, giocatore.idSquadra);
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
