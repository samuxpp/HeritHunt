import { resolve } from 'node:path';

function obbligatoria(nome: string): string {
  const valore = process.env[nome];
  if (!valore) throw new Error(`Variabile d'ambiente mancante: ${nome}`);
  return valore;
}

export function leggiConfigurazione() {
  const segretoJwt = obbligatoria('JWT_SECRET');
  if (segretoJwt.length < 32) throw new Error('JWT_SECRET deve avere almeno 32 caratteri');
  return {
    databaseUrl: obbligatoria('DATABASE_URL'),
    segretoJwt,
    porta: Number(process.env.PORT ?? 3000),
    cartellaContenuti: resolve(process.env.CARTELLA_CONTENUTI ?? '.dati/contenuti'),
    /** Fuori da Docker non c'è Caddy: i pacchetti li serve direttamente Node. */
    serviContenuti: process.env.SERVI_CONTENUTI === 'true',
    datiDemo: process.env.DATI_DEMO === 'true',
    passwordDemo: process.env.PASSWORD_DEMO ?? '',
  };
}

export type Configurazione = ReturnType<typeof leggiConfigurazione>;
export const CONFIGURAZIONE = Symbol('Configurazione');
