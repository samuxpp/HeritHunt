import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { PipeZod } from '../condiviso/validazione.js';
import { Ruoli } from './guardia-ruoli.js';
import { ServizioAutenticazione } from './servizio-autenticazione.js';

const schemaAccesso = z.object({ email: z.string().max(200), password: z.string().max(200) });
const schemaUtente = z.object({
  email: z.email(), password: z.string().min(10).max(200), ruolo: z.enum(['curatore', 'amministratore']),
});
const schemaStato = z.object({ attivo: z.boolean() });

@Controller('auth')
export class AutenticazioneController {
  constructor(@Inject(ServizioAutenticazione) private readonly servizio: ServizioAutenticazione) {}

  @Post('accesso')
  @HttpCode(200)
  accedi(@Body(new PipeZod(schemaAccesso)) dati: z.infer<typeof schemaAccesso>) {
    return this.servizio.accedi(dati.email, dati.password);
  }

  @Get('utenti')
  @Ruoli('amministratore')
  elenca() {
    return this.servizio.elencaUtenti();
  }

  @Post('utenti')
  @Ruoli('amministratore')
  crea(@Body(new PipeZod(schemaUtente)) dati: z.infer<typeof schemaUtente>) {
    return this.servizio.creaUtente(dati.email, dati.password, dati.ruolo);
  }

  @Patch('utenti/:id')
  @Ruoli('amministratore')
  imposta(@Param('id', ParseUUIDPipe) id: string, @Body(new PipeZod(schemaStato)) dati: z.infer<typeof schemaStato>) {
    return this.servizio.impostaAttivo(id, dati.attivo);
  }
}
