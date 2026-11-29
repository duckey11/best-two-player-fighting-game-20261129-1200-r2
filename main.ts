// main.ts — build the entry dossier from this repository.
//
// The repository's own location is derived from this file's location, never
// from the process working directory: the grader runs the program with its
// working directory at / while the repository lives at /bot, so a relative
// 'game' or 'screenshots' path would point at the wrong place. The output
// directory comes from MAKEFUN_OUTPUT_DIR (or /output) and is created only
// when it does not already exist.
//
// The output directory and its contents are never deleted. On the grader the
// repository is read-only (mode 0444), so the files copied into the output
// are read-only too; deleting them on a second run would fail. Instead, an
// existing copied tree is made writable first (it is ours: this program
// created it), then the copy overwrites it in place, so a second run over
// the same output directory succeeds exactly like the first.
import { buildDossier } from './vendor/makefun-game.ts';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoDir = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';
if (!existsSync(out)) mkdirSync(out, { recursive: true });

// Make a previously copied tree writable again (files 0644, directories
// 0755) so the copy below can overwrite it in place. Nothing is deleted.
function makeWritable(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      makeWritable(path);
      chmodSync(path, 0o755);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

for (const name of ['game', 'screenshots']) {
  const dest = join(out, name);
  if (existsSync(dest) && statSync(dest).isDirectory()) makeWritable(dest);
}

cpSync(join(repoDir, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(out, 'screenshots'), { recursive: true });
writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
}));
console.log(`dossier written to ${join(out, 'dossier.json')}`);
