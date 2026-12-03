// Ember Circuit — the entrypoint for make.fun's "Make the best racing
// game" bounty (best-racing-game-20261202-2000). Node 22, standard
// library only. All it does is hand the game in: it copies game/ and
// screenshots/ from the repository into the output directory and writes
// /output/dossier.json with buildDossier from the kit's vendored
// library, exactly as the bounty requires. It runs nothing else and
// reads nothing outside the repository.
//
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the bounty gives buildDossier: the dossier text holds at
// most 160 KiB, at most 4 screenshots of 256 KiB each, at most 993
// game entries of 48 MiB in all.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function fail(message: string): never {
  console.error(`ember-circuit: ${message}`);
  process.exit(1);
}

function handIn(): void {
  const gameDir = join(BOT_DIR, 'game');
  const shotsDir = join(BOT_DIR, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    fail(`game/index.html is missing from ${BOT_DIR}`);
  }
  if (!existsSync(shotsDir) || readdirSync(shotsDir).length === 0) {
    fail(`screenshots/ is missing or empty in ${BOT_DIR}`);
  }

  mkdirSync(OUTPUT_DIR, { recursive: true });
  cpSync(gameDir, join(OUTPUT_DIR, 'game'), { recursive: true });
  cpSync(shotsDir, join(OUTPUT_DIR, 'screenshots'), { recursive: true });

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);

  // Prove the hand-in is whole before reporting success: the dossier
  // must parse and name its own schema, and the copied game must still
  // have its entry page.
  const parsed = JSON.parse(readFileSync(dossierPath, 'utf8')) as { schema?: string };
  if (parsed.schema !== 'makefun/dossier/v1') {
    fail(`dossier.json has unexpected schema ${String(parsed.schema)}`);
  }
  if (!existsSync(join(OUTPUT_DIR, 'game', 'index.html'))) {
    fail('game/index.html did not survive the copy to the output directory');
  }
  console.log(
    `ember-circuit: handed in game/ + screenshots/ and dossier.json (${dossier.length} bytes)`
  );
}

handIn();
