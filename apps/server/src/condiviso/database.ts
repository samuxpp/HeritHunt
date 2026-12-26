import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

/** Unico punto di accesso a PostgreSQL per gli adattatori in uscita. */
export interface DatabaseRelazionale {
  eseguiQuery<Riga>(sql: string, parametri?: unknown[]): Promise<Riga[]>;
  eseguiScript(sql: string): Promise<void>;
}

export const DATABASE = Symbol('DatabaseRelazionale');

export class DatabasePostgres implements DatabaseRelazionale {
  private readonly pool: pg.Pool;

  constructor(url: string) {
    this.pool = new pg.Pool({ connectionString: url, max: 20 });
  }

  async eseguiQuery<Riga>(sql: string, parametri: unknown[] = []): Promise<Riga[]> {
    return (await this.pool.query(sql, parametri)).rows as Riga[];
  }

  async eseguiScript(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}

const CARTELLA_MIGRAZIONI = fileURLToPath(new URL('../../migrazioni/', import.meta.url));

/** Applica in ordine i file SQL non ancora eseguiti. */
export async function applicaMigrazioni(db: DatabaseRelazionale): Promise<void> {
  await db.eseguiScript('CREATE TABLE IF NOT EXISTS migrazioni (nome text PRIMARY KEY)');
  const eseguite = new Set((await db.eseguiQuery<{ nome: string }>('SELECT nome FROM migrazioni')).map((r) => r.nome));
  for (const nome of (await readdir(CARTELLA_MIGRAZIONI)).filter((f) => f.endsWith('.sql')).sort()) {
    if (eseguite.has(nome)) continue;
    const sql = await readFile(`${CARTELLA_MIGRAZIONI}${nome}`, 'utf8');
    await db.eseguiScript(`BEGIN;\n${sql}\nINSERT INTO migrazioni (nome) VALUES ('${nome}');\nCOMMIT;`);
  }
}
