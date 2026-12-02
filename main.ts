// SPELLBLADE entry (Node 22, standard library only): the game is this directory's
// game/ folder, plain static files a desktop browser loads offline (game/index.html
// and its ES modules, no library and no network request), and this program hands it
// in. It copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES, buildDossier, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse an
// entry the scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files, in all, or a path under game/
// over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * A quick pre-flight over /output before buildDossier runs: every problem it
 * would refuse, one line each, so a local run names all of them at once.
 */
function preflight(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const countTree = (root: string): { entries: number; bytes: number } => {
    let entries = 0;
    let bytes = 0;
    const stack = [root];
    while (stack.length > 0) {
      const current = stack.pop()!;
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        entries += 1;
        const path = join(current, entry.name);
        const stat = lstatSync(path);
        if (stat.isDirectory()) stack.push(path);
        else if (stat.isFile()) bytes += stat.size;
        else found.push(`dossier: ${path} is a symbolic link or special file`);
        if (Buffer.byteLength(path.slice(root.length + 1)) > GAME_PATH_MAX_BYTES) {
          found.push(`dossier cap: ${path} is over ${GAME_PATH_MAX_BYTES} bytes`);
        }
      }
    }
    return { entries, bytes };
  };
  if (!existsSync(gameDir)) {
    found.push('dossier: game/ is missing');
  } else {
    const tree = countTree(gameDir);
    if (tree.entries > 993) found.push(`dossier cap: game/ has ${tree.entries} entries (max 993)`);
    if (tree.bytes > 50331648) found.push(`dossier cap: game/ is ${tree.bytes} bytes (max 50331648)`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('dossier: game/index.html is missing');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
    }
  }
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) {
      found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${DOSSIER_MAX_IMAGES})`);
    }
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > DOSSIER_MAX_BYTES) {
        found.push(`dossier cap: screenshots/${name} is ${size} bytes (max ${DOSSIER_MAX_BYTES})`);
      }
    }
  }
  return found;
}

try {
  const problems = preflight(out);
  if (problems.length > 0) {
    throw new DossierError(`preflight: ${problems.join('; ')}`);
  }
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
