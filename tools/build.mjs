import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chmodSync, renameSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
process.env.PATH = [process.env.PATH, join(homedir(), '.blood/bin'), '/opt/homebrew/opt/lld/bin',
  '/opt/homebrew/opt/lld@22/bin', '/usr/local/opt/lld/bin'].join(delimiter);
function blood(...args) {
  const result = spawnSync('blood', args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
if (process.argv[2] === 'test') blood('test', 'game');
const out = 'docs/hunt.wasm';
blood('build', 'game', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', out + '.fresh');
const bytes = readFileSync(out + '.fresh');
const module = new WebAssembly.Module(bytes);
if (WebAssembly.Module.imports(module).length) throw new Error('Expected a standalone WebAssembly build');
chmodSync(out + '.fresh', 0o644);
renameSync(out + '.fresh', out);
console.log('Blood Hunt', bytes.length, 'bytes,', gzipSync(bytes).length, 'gzipped');
await import('./offline.mjs');
