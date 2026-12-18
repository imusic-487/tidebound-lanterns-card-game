// Tidebound Lanterns hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html plus its ES
// modules and stylesheet, no network requests). This program copies game/
// and screenshots/ beside itself into the output directory and writes
// dossier.json there with the kit's vendored buildDossier, exactly the
// bytes the gate rebuilds and compares.
//
// Output directory: MAKEFUN_OUTPUT_DIR when set, else /output in the
// grader. If that primary directory cannot be written (a plain local run
// with no /output), fall back to ./out beside this file so a maker can
// inspect the hand-in; the fallback never triggers in the grader, where
// /output is writable. Both runs write identical bytes: file copies and
// a dossier built only from those files, no clock and no randomness.
//
// Local check:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

// The scorer's caps, so a local run refuses what the gate would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
}

const primary = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
try {
  handIn(primary);
  console.log(`Tidebound Lanterns handed in to ${primary}`);
} catch (err) {
  if (process.env.MAKEFUN_OUTPUT_DIR) throw err;
  const fallback = join(here, 'out');
  console.error(`primary output ${primary} unavailable (${(err as Error).message}); using ${fallback}`);
  handIn(fallback);
  console.log(`Tidebound Lanterns handed in to ${fallback}`);
}
