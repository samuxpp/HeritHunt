import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { CONFIGURAZIONE, type Configurazione } from './condiviso/configurazione.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['log', 'warn', 'error'] });
const config = app.get<Configurazione>(CONFIGURAZIONE);

app.setGlobalPrefix('api');
app.enableShutdownHooks();
if (config.serviContenuti) app.useStaticAssets(config.cartellaContenuti, { prefix: '/contenuti/' });
await app.listen(config.porta);
