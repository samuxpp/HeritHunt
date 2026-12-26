import {
  type CanActivate, createParamDecorator, type ExecutionContext, ForbiddenException, Inject, Injectable,
  SetMetadata, UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Ruolo } from '@herithunt/regole';
import type { Request } from 'express';
import { type Identita, ServizioAutenticazione } from './servizio-autenticazione.js';

type RichiestaAutenticata = Request & { identita?: Identita };

export const Ruoli = (...ruoli: Ruolo[]) => SetMetadata('ruoli', ruoli);

/** Identità verificata dal token, disponibile nei controller protetti. */
export const IdentitaCorrente = createParamDecorator(
  (_: unknown, contesto: ExecutionContext) => contesto.switchToHttp().getRequest<RichiestaAutenticata>().identita,
);

@Injectable()
export class GuardiaRuoli implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ServizioAutenticazione) private readonly autenticazione: ServizioAutenticazione,
  ) {}

  async canActivate(contesto: ExecutionContext): Promise<boolean> {
    const ruoli = this.reflector.getAllAndOverride<Ruolo[] | undefined>('ruoli', [contesto.getHandler(), contesto.getClass()]);
    if (!ruoli) return true;
    const richiesta = contesto.switchToHttp().getRequest<RichiestaAutenticata>();
    const token = richiesta.headers.authorization?.replace(/^Bearer /, '');
    if (!token) throw new UnauthorizedException('Accesso richiesto');
    richiesta.identita = await this.autenticazione.verificaToken(token);
    if (!ruoli.includes(richiesta.identita.ruolo)) throw new ForbiddenException('Permessi insufficienti');
    return true;
  }
}
