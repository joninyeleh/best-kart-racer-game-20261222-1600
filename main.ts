import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

// Build-time knobs, stated once up front.
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const TEXT_MAX_BYTES = 163840;
const SCREENSHOTS_MAX = 4;
const SCREENSHOTS_MAX_BYTES = 262144;
const GAME_MAX_FILES = 993;
const GAME_MAX_BYTES = 50331648;
const GAME_PATH_MAX_BYTES = 1000;

// ---------------------------------------------------------------------------
// The game root lives next to this script in this repository.
// ---------------------------------------------------------------------------
const APP_ROOT = join(import.meta.dirname ?? process.cwd());
const SOURCE_GAME = join(APP_ROOT, 'game');
const SOURCE_SHOTS = join(APP_ROOT, 'screenshots');

/** Recursively copy a directory tree using only Node stdlib. */
function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
    } else {
      writeFileSync(to, readFileSync(from));
    }
  }
}

// Place game/ and screenshots/ beside the output dossier.
copyTree(SOURCE_GAME, join(OUTPUT_DIR, 'game'));
copyTree(SOURCE_SHOTS, join(OUTPUT_DIR, 'screenshots'));

// Assemble the dossier through the vendored builder with the required caps.
const dossier = buildDossier(OUTPUT_DIR, {
  text_max_bytes: TEXT_MAX_BYTES,
  screenshots: { max: SCREENSHOTS_MAX, max_bytes: SCREENSHOTS_MAX_BYTES },
  game_max_files: GAME_MAX_FILES,
  game_max_bytes: GAME_MAX_BYTES,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
});

const outputPath = join(OUTPUT_DIR, 'dossier.json');
writeFileSync(outputPath, dossier);

const size = statSync(outputPath).size;
console.log(`dossier.json -> ${outputPath} (${size} bytes)`);
console.log(`output tree: ${readdirSync(OUTPUT_DIR).sort().join(', ')}`);