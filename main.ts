// main.ts — build the entry dossier from this repository.
// Reads MAKEFUN_OUTPUT_DIR (or /output), copies game/ and screenshots/
// into it, and writes /output/dossier.json with buildDossier.
// The output directory itself is never removed: on the grader it is a
// mount point, so only its contents are cleared, and it is created
// only when it does not already exist.
import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';
if (!existsSync(out)) mkdirSync(out, { recursive: true });
// Clear only the contents of the output directory, never the directory.
for (const entry of readdirSync(out)) rmSync(join(out, entry), { recursive: true, force: true });
cpSync('game', join(out, 'game'), { recursive: true });
cpSync('screenshots', join(out, 'screenshots'), { recursive: true });
writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
}));
console.log(`dossier written to ${join(out, 'dossier.json')}`);
