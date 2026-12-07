// Kampung Derby — hand-in program (Node 22, no build step).
//
// It gathers the entry into the output directory: the playable game and
// its screenshots, copied as they are, plus the dossier the kit's
// buildDossier writes from them. Run it with `node main.ts`; outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output.
//
// The output directory itself is a mount point the grader owns: the
// program must never remove, rename or chmod it — only the entries
// inside it. (Removing /output itself fails with EACCES and exits 1.)

import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Make a whole tree writable, so a read-only copy (e.g. from a
// read-only repo checkout) can be removed again.
function makeWritableRecursive(p: string): void {
  const st = statSync(p);
  if (st.isDirectory()) {
    chmodSync(p, 0o755);
    for (const entry of readdirSync(p)) {
      makeWritableRecursive(join(p, entry));
    }
  } else {
    chmodSync(p, 0o644);
  }
}

// Clear the entries inside dir, never dir itself.
function clearDirContents(dir: string): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    try {
      rmSync(p, { recursive: true, force: true });
    } catch {
      // A read-only directory cannot lose its children until it is
      // writable again; retry after loosening the whole entry. If the
      // entry belongs to another user the chmod fails and the removal
      // below reports the removal error itself.
      try {
        makeWritableRecursive(p);
      } catch {
        // Not ours to loosen; the removal below will say so.
      }
      rmSync(p, { recursive: true, force: true });
    }
  }
}

// Normalise a copied tree so every file is 0644 and every directory
// 0755: readable by any user that later reads the output.
function normalizeModes(p: string): void {
  const st = statSync(p);
  if (st.isDirectory()) {
    chmodSync(p, 0o755);
    for (const entry of readdirSync(p)) {
      normalizeModes(join(p, entry));
    }
  } else {
    chmodSync(p, 0o644);
  }
}

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outDir, name);
  cpSync(from, to, { recursive: true });
  normalizeModes(to);
  console.log(`copied ${name}/ -> ${to}`);
}

mkdirSync(outDir, { recursive: true });
clearDirContents(outDir);

copyTree('game');
copyTree('screenshots');

const dossier = buildDossier(outDir, caps);
const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossier);
chmodSync(dossierPath, 0o644);
console.log(`wrote dossier.json (${dossier.length} bytes) to ${outDir}`);
