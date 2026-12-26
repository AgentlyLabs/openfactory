// Which AI works for each role of a factory: the person's own choice, in their home folder and never in the project. Each choice is a new small file,
// and the newest one for a role counts.
import fs from 'node:fs';
import path from 'node:path';
import { git } from './read.mjs';
import { home, keepNew, own } from './run.mjs';

const real = (dir) => { try { return fs.realpathSync.native(path.resolve(dir)); } catch { return path.resolve(dir); } };
/** The project a folder belongs to, so every part of it has the same choice. */
const topOf = (folder) => { try { const r = git(folder, ['rev-parse', '--show-toplevel']); return real(r.status === 0 ? r.stdout.trim() : folder); } catch { return real(folder); } };

/** Who was chosen: `{ builder: 'claude', reviewer: 'codex' }`, without the roles nobody chose for. */
export function chosenFor(folder) {
  const at = path.join(home(), 'roles');
  if (!fs.existsSync(at)) return {};
  const top = topOf(folder);
  const all = {};
  for (const f of fs.readdirSync(at).filter((x) => x.endsWith('.json')).sort()) {
    let c;
    try { c = JSON.parse(fs.readFileSync(path.join(at, f), 'utf8')); } catch { continue; } // one that broke while it was written
    if (c?.folder === top && typeof c.role === 'string') all[c.role] = typeof c.worker === 'string' ? c.worker : null;
  }
  return Object.fromEntries(Object.entries(all).filter(([, w]) => w));
}

let count = 0;
/** Keeps a choice. Without a worker the role is open again. */
export function choose(folder, role, worker) {
  const name = `${String(Date.now()).padStart(15, '0')}-${String(count++).padStart(6, '0')}-${process.pid}.json`;
  keepNew(own('roles'), name, JSON.stringify({ folder: topOf(folder), role, worker: worker ?? null }));
}
