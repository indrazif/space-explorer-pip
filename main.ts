// Lanternfall hand-in (Node 22, standard library only).
// v3: the four screenshots are the title screen, a derelict salvage with a named captain's
// transmission, the star chart with quests, and surface operations with outfitter upgrades.
// Copies the static game (game/) and its screenshots (screenshots/) from beside this file into
// /output, or $MAKEFUN_OUTPUT_DIR outside the grader, then writes dossier.json with the kit's
// unchanged buildDossier so the judge's summary matches the files byte for byte.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps: only text_max_bytes shapes the bytes, the rest refuse what the gate would refuse. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  try {
    const text = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), text);
    const bytes = Buffer.byteLength(text);
    if (bytes > 1572864) {
      console.error(`main.ts: dossier.json is ${bytes} bytes, over the 1.5 MiB cap`);
      process.exitCode = 1;
    } else {
      console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${bytes} bytes)`);
    }
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

/** The four shots the judge sees, cover first: title screen, derelict salvage + NPC transmission,
 *  star chart with the quest list, and surface operations with the outfitter upgrades.
 *  Warn early if one went missing from the repository. */
const SHOTS = ['1-cover.jpg', '2-salvage.jpg', '3-starmap.jpg', '4-surface.jpg'];

function checkShots(): void {
  const dir = join(here, 'screenshots');
  const have = existsSync(dir) ? readdirSync(dir) : [];
  const missing = SHOTS.filter((name) => !have.includes(name));
  if (missing.length) console.error(`main.ts: screenshots missing: ${missing.join(', ')}`);
}

checkShots();
copyEntry();
writeDossier();
