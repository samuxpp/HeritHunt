import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PacchettoItinerario, VoceIndice } from '@herithunt/regole';

/** Porta in uscita verso la distribuzione statica (volume servito da Caddy, che simula la CDN). */
export interface IPubblicatorePacchetti {
  pubblica(pacchetto: PacchettoItinerario, indice: VoceIndice[]): Promise<void>;
  /** Toglie dalla distribuzione tutti i pacchetti; le immagini restano. */
  svuota(): Promise<void>;
  /** Salva un'immagine e ne restituisce l'URL pubblico. */
  salvaImmagine(contenuto: Buffer, estensione: string): Promise<string>;
}

export const PUBBLICATORE = Symbol('IPubblicatorePacchetti');

export class PubblicatoreFileStatici implements IPubblicatorePacchetti {
  constructor(private readonly cartella: string) {}

  async pubblica(pacchetto: PacchettoItinerario, indice: VoceIndice[]) {
    await this.scrivi('itinerari', `${pacchetto.id}.json`, JSON.stringify(pacchetto));
    await this.scrivi('itinerari', 'indice.json', JSON.stringify(indice));
  }

  async svuota() {
    await rm(join(this.cartella, 'itinerari'), { recursive: true, force: true });
  }

  async salvaImmagine(contenuto: Buffer, estensione: string) {
    const nome = `${randomUUID()}.${estensione}`;
    await this.scrivi('immagini', nome, contenuto);
    return `/contenuti/immagini/${nome}`;
  }

  /** Scrive su un file temporaneo e poi lo rinomina: nessuno può leggere un pacchetto a metà. */
  private async scrivi(sottocartella: string, nome: string, contenuto: string | Buffer) {
    const cartella = join(this.cartella, sottocartella);
    await mkdir(cartella, { recursive: true });
    const temporaneo = join(cartella, `.${randomUUID()}.tmp`);
    await writeFile(temporaneo, contenuto);
    await rename(temporaneo, join(cartella, nome));
  }
}
