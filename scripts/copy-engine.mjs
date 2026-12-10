// Copies the single-threaded "lite" Stockfish WASM build into public/engine so it
// ships inside the app bundle (no network needed at runtime).
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'stockfish', 'bin');
const dest = join(root, 'public', 'engine');
mkdirSync(dest, { recursive: true });
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  const from = join(src, f);
  if (!existsSync(from)) throw new Error(`Missing ${from}. Run npm install first.`);
  copyFileSync(from, join(dest, f));
}
console.log('Engine copied to public/engine');
