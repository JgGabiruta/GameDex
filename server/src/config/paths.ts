/** Caminhos absolutos da pasta server/ (independem do diretório atual). */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ENV_FILE = path.join(SERVER_ROOT, '.env');
export const ENV_EXAMPLE_FILE = path.join(SERVER_ROOT, '.env.example');
/** Dados do PostgreSQL embutido (fora do Git). */
export const PG_DATA_DIR = path.join(SERVER_ROOT, '.pgdata');
