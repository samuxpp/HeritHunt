import {
  BadRequestException, Body, Controller, Get, HttpCode, Inject, Param, Post, Put, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { RAGGIO_MINIMO_METRI } from '@herithunt/regole';
import { z } from 'zod';
import { Ruoli } from '../autenticazione/guardia-ruoli.js';
import { PipeZod } from '../condiviso/validazione.js';
import { ServizioContenuti } from './servizio-contenuti.js';

const testo = (max: number) => z.string().trim().min(1).max(max);

const schemaItinerario = z.object({ titolo: testo(100), descrizione: testo(500) });
const schemaPunto = z.object({
  ordine: z.int().min(1).max(100),
  nome: testo(100),
  descrizione: testo(300),
  storia: testo(5000),
  immagine: z.string().startsWith('/contenuti/immagini/').nullable(),
  geofence: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    raggioMetri: z.int().min(RAGGIO_MINIMO_METRI).max(200),
  }),
  quiz: z.object({
    domanda: testo(300),
    opzioni: z.array(z.object({ id: testo(10), testo: testo(200) })).min(2).max(6),
    idOpzioneCorretta: testo(10),
    spiegazione: testo(500),
    punti: z.int().min(1).max(500),
  }).refine((q) => q.opzioni.some((o) => o.id === q.idOpzioneCorretta), 'La risposta corretta non è tra le opzioni'),
  attivo: z.boolean(),
});

const ESTENSIONI: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

@Controller('contenuti')
@Ruoli('curatore', 'amministratore')
export class ContenutiController {
  constructor(@Inject(ServizioContenuti) private readonly servizio: ServizioContenuti) {}

  @Get('itinerari')
  elenca() {
    return this.servizio.elencaItinerari();
  }

  @Post('itinerari')
  creaItinerario(@Body(new PipeZod(schemaItinerario)) dati: z.infer<typeof schemaItinerario>) {
    return this.servizio.creaItinerario(dati.titolo, dati.descrizione);
  }

  @Get('itinerari/:id')
  dettaglio(@Param('id') id: string) {
    return this.servizio.dettaglio(id);
  }

  @Post('itinerari/:id/punti')
  creaPunto(@Param('id') id: string, @Body(new PipeZod(schemaPunto)) dati: z.infer<typeof schemaPunto>) {
    return this.servizio.creaPunto(id, dati);
  }

  @Put('itinerari/:id/punti/:idPoi')
  aggiornaPunto(
    @Param('id') id: string, @Param('idPoi') idPoi: string,
    @Body(new PipeZod(schemaPunto)) dati: z.infer<typeof schemaPunto>,
  ) {
    return this.servizio.aggiornaPunto(id, idPoi, dati);
  }

  @Post('itinerari/:id/pubblica')
  @HttpCode(200)
  pubblica(@Param('id') id: string) {
    return this.servizio.pubblica(id);
  }

  @Post('immagini')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  async caricaImmagine(@UploadedFile() file?: Express.Multer.File) {
    const estensione = file && ESTENSIONI[file.mimetype];
    if (!file || !estensione) throw new BadRequestException('Serve un file JPEG, PNG o WebP');
    return { url: await this.servizio.salvaImmagine(file.buffer, estensione) };
  }
}
