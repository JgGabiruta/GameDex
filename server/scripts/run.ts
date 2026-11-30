/** Executa um comando de terminal dentro de server/, mostrando a saída. */
import { spawn } from 'node:child_process';

import { SERVER_ROOT } from '../src/config/paths';

interface RunOptions {
  env?: NodeJS.ProcessEnv;
  /** Esconde a saída (mostra só se o comando falhar). */
  quiet?: boolean;
}

export function runCommand(command: string, options: RunOptions = {}): Promise<number> {
  const { env = {}, quiet = false } = options;
  if (!quiet) console.log(`\n> ${command}`);
  return new Promise((resolve) => {
    const child = spawn(command, {
      cwd: SERVER_ROOT,
      shell: true,
      stdio: quiet ? 'pipe' : 'inherit',
      env: { ...process.env, ...env },
    });
    let output = '';
    child.stdout?.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr?.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.once('error', (error) => {
      console.error(error);
      resolve(1);
    });
    child.once('exit', (code) => {
      if (quiet && code !== 0) console.error(`> ${command}\n${output}`);
      resolve(code ?? 1);
    });
  });
}

/** Igual a `runCommand`, mas lança erro se o comando falhar. */
export async function runOrThrow(command: string, options: RunOptions = {}): Promise<void> {
  const code = await runCommand(command, options);
  if (code !== 0) throw new Error(`O comando "${command}" falhou (código ${code}).`);
}
