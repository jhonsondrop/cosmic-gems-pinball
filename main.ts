// Cosmic Gems Pinball - make.fun entry runner (Node 22+ standard library only)
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output) and builds dossier.json.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const destinationDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function diagnoseRefusals(dir: string, caps: DossierCaps): string[] {
  const issues: string[] = [];
  const fmt = (val: number): string => val.toLocaleString('en-US');

  const isDirectory = (target: string): boolean => {
    try {
      return lstatSync(target).isDirectory();
    } catch {
      return false;
    }
  };

  const gameRoot = join(dir, 'game');
  if (!isDirectory(gameRoot)) {
    issues.push('dossier: game/ directory is missing');
  } else {
    const maxEntries = caps.game_max_files ?? Infinity;
    const maxBytes = caps.game_max_bytes ?? Infinity;
    const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
    const files: { path: string; bytes: number }[] = [];
    const dirs: string[] = [];
    let entryCount = 0;

    const queue = [''];
    while (queue.length > 0) {
      const rel = queue.pop()!;
      const abs = rel === '' ? gameRoot : join(gameRoot, rel);
      for (const item of readdirSync(abs, { withFileTypes: true })) {
        const relPath = rel === '' ? item.name : `${rel}/${item.name}`;
        const pathLen = Buffer.byteLength(relPath, 'utf8');
        if (pathLen > maxPathBytes) {
          issues.push(`dossier cap: game/${relPath} is ${fmt(pathLen)} bytes (max ${fmt(maxPathBytes)})`);
        }
        entryCount++;
        const st = lstatSync(join(gameRoot, relPath));
        if (st.isDirectory()) {
          dirs.push(relPath);
          queue.push(relPath);
        } else if (st.isFile()) {
          files.push({ path: relPath, bytes: st.size });
        } else {
          issues.push(`dossier: game/${relPath} is a symlink or special file`);
        }
      }
    }

    if (entryCount > maxEntries) {
      issues.push(`dossier cap: game/ contains ${fmt(entryCount)} entries (max ${fmt(maxEntries)})`);
    }
    const totalSize = files.reduce((sum, f) => sum + f.bytes, 0);
    if (totalSize > maxBytes) {
      issues.push(`dossier cap: game/ total ${fmt(totalSize)} bytes (max ${fmt(maxBytes)})`);
    }
    const indexEntry = files.find((f) => f.path === 'index.html');
    if (dirs.includes('index.html')) {
      issues.push('dossier: game/index.html is a directory');
    } else if (!indexEntry) {
      issues.push('dossier: game/index.html is missing');
    } else if (indexEntry.bytes > INDEX_HTML_MAX_BYTES) {
      issues.push(`dossier cap: game/index.html is ${fmt(indexEntry.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsRoot = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsRoot)) {
    issues.push('dossier: screenshots/ directory is missing');
  } else {
    const names = readdirSync(shotsRoot, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (names.length === 0) issues.push('dossier: screenshots/ has no image files');
    if (names.length > maxShots) {
      issues.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)})`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const fullPath = join(shotsRoot, name);
      const bytes = lstatSync(fullPath).size;
      if (bytes > maxShotBytes) {
        issues.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const header = Buffer.alloc(8);
      const fd = openSync(fullPath, 'r');
      try {
        readSync(fd, header, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const validPng = header.equals(pngMagic);
      const validJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
      if (!validPng && !validJpeg) {
        issues.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
      }
    }
  }

  return issues;
}

function run(): void {
  mkdirSync(destinationDir, { recursive: true });
  cpSync(join(projectRoot, 'game'), join(destinationDir, 'game'), { recursive: true });
  mkdirSync(join(destinationDir, 'screenshots'), { recursive: true });
  if (existsSync(join(projectRoot, 'screenshots'))) {
    cpSync(join(projectRoot, 'screenshots'), join(destinationDir, 'screenshots'), { recursive: true });
  }

  try {
    const dossier = buildDossier(destinationDir, DOSSIER_CAPS);
    writeFileSync(join(destinationDir, 'dossier.json'), dossier);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    const problems = diagnoseRefusals(destinationDir, DOSSIER_CAPS);
    console.error(`main.ts: buildDossier failed: ${err.message}`);
    for (const line of problems) {
      console.error(`  ${line}`);
    }
    process.exitCode = 1;
  }
}

run();
