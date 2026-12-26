import { randomInt, randomUUID } from 'node:crypto';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { SessioneGiocatore } from '@herithunt/regole';
import { ServizioAutenticazione } from '../autenticazione/servizio-autenticazione.js';
import { ARCHIVIO_SQUADRE, type IArchivioSquadre, type Squadra } from './archivio-squadre.js';

/** Senza 0/O e 1/I, facili da confondere quando il codice si detta a voce. */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const nuovoCodice = () => Array.from({ length: 6 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

@Injectable()
export class ServizioSquadre {
  constructor(
    @Inject(ARCHIVIO_SQUADRE) private readonly archivio: IArchivioSquadre,
    @Inject(ServizioAutenticazione) private readonly autenticazione: ServizioAutenticazione,
  ) {}

  async crea(nome: string, nickname: string, codiceInvito = nuovoCodice()): Promise<SessioneGiocatore> {
    const squadra: Squadra = { id: randomUUID(), nome, codiceInvito };
    if (!(await this.archivio.creaSquadra(squadra))) throw new ConflictException('Codice già in uso, riprova');
    return this.aggiungi(squadra, nickname);
  }

  async entra(codiceInvito: string, nickname: string): Promise<SessioneGiocatore> {
    const squadra = await this.archivio.trovaPerCodice(codiceInvito.toUpperCase());
    if (!squadra) throw new NotFoundException('Nessuna squadra con questo codice');
    return this.aggiungi(squadra, nickname);
  }

  anonimizzaGiocatore(idGiocatore: string): Promise<void> {
    return this.archivio.anonimizzaGiocatore(idGiocatore);
  }

  private async aggiungi(squadra: Squadra, nickname: string): Promise<SessioneGiocatore> {
    const idGiocatore = randomUUID();
    if (!(await this.archivio.aggiungiGiocatore(idGiocatore, squadra.id, nickname))) {
      throw new ConflictException('Nickname già usato in questa squadra');
    }
    return {
      token: await this.autenticazione.creaTokenGiocatore(idGiocatore, squadra.id),
      idGiocatore, nickname, idSquadra: squadra.id, nomeSquadra: squadra.nome, codiceInvito: squadra.codiceInvito,
    };
  }
}
