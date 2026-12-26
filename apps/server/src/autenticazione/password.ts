import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriva = promisify<string, Buffer, number, Buffer>(scrypt);

export async function creaHash(password: string): Promise<string> {
  const sale = randomBytes(16);
  return `${sale.toString('hex')}:${(await deriva(password, sale, 32)).toString('hex')}`;
}

export async function verificaHash(password: string, hash: string): Promise<boolean> {
  const [sale, atteso] = hash.split(':');
  const calcolato = await deriva(password, Buffer.from(sale, 'hex'), 32);
  return timingSafeEqual(calcolato, Buffer.from(atteso, 'hex'));
}
