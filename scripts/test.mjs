/**
 * Roda a suíte de testes.
 *
 * Os testes ficam em `tests/*.test.ts` e importam o código-fonte direto. Como o
 * projeto não usa runner de TypeScript, o esbuild (já presente como dependência
 * do Vite) gera um bundle por arquivo em `.tavern-tests/` e o `node --test`
 * executa. Assim `npm test` não adiciona dependência nenhuma.
 */
import { spawnSync } from 'node:child_process';
import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';

const OUT_DIR = '.tavern-tests';
const TEST_DIR = 'tests';

const files = (await readdir(TEST_DIR)).filter((name) => name.endsWith('.test.ts')).sort();
if (files.length === 0) {
  console.error('Nenhum teste encontrado em tests/.');
  process.exit(1);
}

await rm(OUT_DIR, { recursive: true, force: true });
await build({
  entryPoints: files.map((name) => path.join(TEST_DIR, name)),
  outdir: OUT_DIR,
  bundle: true,
  platform: 'node',
  format: 'esm',
  outExtension: { '.js': '.mjs' },
  target: ['node20'],
  logLevel: 'warning',
});

const outputs = files.map((name) => path.join(OUT_DIR, name.replace(/\.ts$/, '.mjs')));
const result = spawnSync(process.execPath, ['--test', ...outputs], { stdio: 'inherit' });
process.exit(result.status ?? 1);
