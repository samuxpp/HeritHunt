import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

/** Valida il corpo di una richiesta al confine tra HTTP e dominio. */
export class PipeZod<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(valore: unknown): T {
    const esito = this.schema.safeParse(valore);
    if (esito.success) return esito.data;
    const problemi = esito.error.issues.map((i) => `${i.path.join('.') || 'corpo'}: ${i.message}`);
    throw new BadRequestException(problemi.join('; '));
  }
}
