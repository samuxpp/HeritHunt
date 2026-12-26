import { randomUUID } from 'node:crypto';
import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ARCHIVIO_UTENTI, type IArchivioUtenti, type RuoloUtente } from './archivio-utenti.js';
import { creaHash, verificaHash } from './password.js';

/** Contenuto del token: un giocatore (anonimo, con squadra) oppure un utente del back-office. */
export type Identita =
  | { ruolo: 'giocatore'; idGiocatore: string; idSquadra: string }
  | { ruolo: RuoloUtente; idUtente: string };

@Injectable()
export class ServizioAutenticazione {
  constructor(
    @Inject(ARCHIVIO_UTENTI) private readonly utenti: IArchivioUtenti,
    @Inject(JwtService) private readonly jwt: JwtService,
  ) {}

  async accedi(email: string, password: string) {
    const utente = await this.utenti.trovaPerEmail(email.toLowerCase());
    if (!utente?.attivo || !(await verificaHash(password, utente.passwordHash))) {
      throw new UnauthorizedException('Credenziali non valide');
    }
    const identita: Identita = { ruolo: utente.ruolo, idUtente: utente.id };
    return { token: await this.jwt.signAsync(identita, { expiresIn: '8h' }), email: utente.email, ruolo: utente.ruolo };
  }

  /** Durata lunga: un token scaduto a metà visita bloccherebbe la sincronizzazione. */
  creaTokenGiocatore(idGiocatore: string, idSquadra: string): Promise<string> {
    const identita: Identita = { ruolo: 'giocatore', idGiocatore, idSquadra };
    return this.jwt.signAsync(identita, { expiresIn: '90d' });
  }

  async verificaToken(token: string): Promise<Identita> {
    const identita = await this.jwt.verifyAsync<Identita>(token).catch(() => {
      throw new UnauthorizedException('Sessione non valida o scaduta');
    });
    if (identita.ruolo !== 'giocatore' && !(await this.utenti.trovaPerId(identita.idUtente))?.attivo) {
      throw new UnauthorizedException('Account disattivato');
    }
    return identita;
  }

  async elencaUtenti() {
    return (await this.utenti.elenca()).map(({ id, email, ruolo, attivo }) => ({ id, email, ruolo, attivo }));
  }

  async creaUtente(email: string, password: string, ruolo: RuoloUtente): Promise<void> {
    const creato = await this.utenti.crea({
      id: randomUUID(), email: email.toLowerCase(), passwordHash: await creaHash(password), ruolo, attivo: true,
    });
    if (!creato) throw new ConflictException('Email già registrata');
  }

  impostaAttivo(id: string, attivo: boolean): Promise<void> {
    return this.utenti.impostaAttivo(id, attivo);
  }
}
