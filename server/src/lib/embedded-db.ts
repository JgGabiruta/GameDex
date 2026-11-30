/**
 * PostgreSQL EMBUTIDO (pacote embedded-postgres): baixa os binários oficiais
 * do PostgreSQL via npm e roda um servidor local, com os dados em
 * server/.pgdata. Assim o projeto roda sem instalar PostgreSQL nem Docker.
 *
 * Com EMBEDDED_DB=false nada disso é usado e a API conecta em qualquer
 * PostgreSQL externo (local, Docker, Supabase...) pela DATABASE_URL.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';

import { PG_DATA_DIR } from '../config/paths';

export interface EmbeddedDatabase {
  /** `false` quando já havia um PostgreSQL rodando na porta (foi reaproveitado). */
  startedHere: boolean;
  port: number;
  stop: () => Promise<void>;
}

type Logger = (message: string) => void;

/** A porta já está aceitando conexões? */
export function isPortInUse(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (inUse: boolean) => {
      socket.destroy();
      resolve(inUse);
    };
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    socket.setTimeout(1500, () => done(false));
  });
}

/** Testa se a DATABASE_URL aceita login (usando o banco de manutenção "postgres"). */
async function canLogin(databaseUrl: string): Promise<boolean> {
  const client = new pg.Client({ connectionString: maintenanceUrl(databaseUrl) });
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => undefined);
  }
}

function maintenanceUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.pathname = '/postgres';
  return url.toString();
}

/** Caminho do pg_ctl que acompanha os binários do embedded-postgres. */
async function resolvePgCtl(): Promise<string | null> {
  const os = process.platform === 'win32' ? 'windows' : process.platform;
  const pkg = `@embedded-postgres/${os}-${process.arch}`;
  try {
    const mod = (await import(pkg)) as { pg_ctl?: string };
    return mod.pg_ctl && fs.existsSync(mod.pg_ctl) ? mod.pg_ctl : null;
  } catch {
    return null;
  }
}

function run(command: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'ignore', windowsHide: true });
    child.once('error', () => resolve(false));
    child.once('exit', (code) => resolve(code === 0));
  });
}

/**
 * Para o cluster de forma LIMPA com `pg_ctl stop -m fast` (o stop() padrão do
 * embedded-postgres no Windows usa `taskkill /f`, que derruba o processo).
 */
async function stopCluster(instance: EmbeddedPostgres | null): Promise<boolean> {
  const pgCtl = await resolvePgCtl();
  if (pgCtl && (await run(pgCtl, ['stop', '-D', PG_DATA_DIR, '-m', 'fast', '-w', '-t', '60']))) {
    // O processo já terminou: evita que o embedded-postgres tente pará-lo de novo na saída.
    if (instance) (instance as unknown as { process?: unknown }).process = undefined;
    return true;
  }
  if (instance) {
    await instance.stop();
    return true;
  }
  return false;
}

/**
 * Sobe o PostgreSQL embutido (cria o cluster em .pgdata na primeira vez).
 * Se a porta já estiver em uso por um PostgreSQL acessível com as mesmas
 * credenciais (ex.: o `npm run dev` já está rodando), reaproveita-o.
 */
export async function startEmbeddedDatabase(options: {
  databaseUrl: string;
  port: number;
  log?: Logger;
}): Promise<EmbeddedDatabase> {
  const { databaseUrl, port, log = console.log } = options;
  const url = new URL(databaseUrl);

  if (await isPortInUse(port)) {
    if (!(await canLogin(databaseUrl))) {
      throw new Error(
        `A porta ${port} já está em uso por outro programa (ou por um PostgreSQL com outra senha). ` +
          'Libere a porta ou altere DB_PORT/DATABASE_URL no arquivo .env.',
      );
    }
    log(`[db] PostgreSQL já está rodando na porta ${port} — reaproveitando.`);
    return { startedHere: false, port, stop: async () => undefined };
  }

  const recentLogs: string[] = [];
  const keepLog = (message: unknown) => {
    recentLogs.push(String(message));
    if (recentLogs.length > 40) recentLogs.shift();
  };

  const instance = new EmbeddedPostgres({
    databaseDir: PG_DATA_DIR,
    port,
    user: decodeURIComponent(url.username) || 'postgres',
    password: decodeURIComponent(url.password) || 'postgres',
    authMethod: 'scram-sha-256',
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: keepLog,
    onError: keepLog,
  });

  try {
    if (!fs.existsSync(path.join(PG_DATA_DIR, 'PG_VERSION'))) {
      log('[db] Criando o cluster PostgreSQL embutido em server/.pgdata (primeira execução)...');
      await instance.initialise();
    }
    log(`[db] Iniciando o PostgreSQL embutido na porta ${port}...`);
    await instance.start();
  } catch (error) {
    throw new Error(
      `Não foi possível iniciar o PostgreSQL embutido.\n${recentLogs.join('').trim()}`,
      { cause: error },
    );
  }

  let stopped = false;
  return {
    startedHere: true,
    port,
    stop: async () => {
      if (stopped) return;
      stopped = true;
      await stopCluster(instance);
      log('[db] PostgreSQL embutido parado.');
    },
  };
}

/** Para um PostgreSQL embutido que ficou rodando (ex.: após o processo cair). */
export async function stopOrphanCluster(): Promise<boolean> {
  if (!fs.existsSync(path.join(PG_DATA_DIR, 'postmaster.pid'))) return false;
  return stopCluster(null);
}

/** Cria o banco da DATABASE_URL se ele ainda não existir. Devolve `true` se criou. */
export async function ensureDatabaseExists(databaseUrl: string, log: Logger = console.log) {
  const name = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ''));
  if (!name || name === 'postgres') return false;
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error(`Nome de banco inválido na DATABASE_URL: "${name}"`);
  }

  const client = new pg.Client({ connectionString: maintenanceUrl(databaseUrl) });
  try {
    await client.connect();
  } catch (error) {
    // Bancos gerenciados (ex.: Supabase) podem não permitir esse acesso: segue em frente.
    log(`[db] Aviso: não foi possível verificar se o banco "${name}" existe (${String(error)}).`);
    return false;
  }
  try {
    const result = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (result.rowCount) return false;
    await client.query(`CREATE DATABASE "${name}"`);
    log(`[db] Banco "${name}" criado.`);
    return true;
  } finally {
    await client.end().catch(() => undefined);
  }
}
