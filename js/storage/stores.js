// Local storage for questionnaire entries. Nothing here touches the network.
//   Folder mode  : <your folder>/ideas/<id>.json, <your folder>/problems/<id>.json,
//                  plus <your folder>/product-ideas.xlsx (kept up to date)
//   Browser mode : IndexedDB in this browser profile
// Both adapters: kind, label, open(), list(), save(entry), remove(id), writeSpreadsheet(bytes)

import { idbGetAll, idbPut, idbDelete, kv } from './idb.js';

const MODE_KEY = 'pw.storageMode';
const HANDLE_KEY = 'dirHandle';
const SUBDIR = 'ideas';
const PROBLEM_SUBDIR = 'problems';
export const SPREADSHEET_NAME = 'product-ideas.xlsx';
export const ENTRY_FORMAT = 'product-workflow/idea@1';

export const fsSupported = () =>
  'showDirectoryPicker' in window && window.isSecureContext && window.self === window.top;

export function savedMode() {
  try { return localStorage.getItem(MODE_KEY); } catch { return null; }
}
function rememberMode(mode) {
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* storage disabled */ }
}

/** Validate untrusted JSON (from disk or a backup) into a safe entry. */
export function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Not an entry');
  const id = String(raw.id ?? '');
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new Error('Invalid id');
  const answers = {};
  if (raw.answers && typeof raw.answers === 'object') {
    for (const [qid, fields] of Object.entries(raw.answers).slice(0, 200)) {
      if (!/^[\w-]{1,60}$/.test(qid) || !fields || typeof fields !== 'object') continue;
      answers[qid] = {};
      for (const [fid, v] of Object.entries(fields).slice(0, 50)) {
        if (/^[\w-]{1,60}$/.test(fid) && (typeof v === 'string' || typeof v === 'number')) answers[qid][fid] = String(v).slice(0, 50000);
      }
    }
  }
  const now = new Date().toISOString();
  return {
    format: ENTRY_FORMAT,
    kind: raw.kind === 'problem' ? 'problem' : 'idea',
    id,
    title: String(raw.title ?? '').slice(0, 200),
    answers,
    createdAt: String(raw.createdAt || now).slice(0, 40),
    updatedAt: String(raw.updatedAt || now).slice(0, 40),
  };
}

// ---------------- browser storage (IndexedDB) ----------------
export class IdbStore {
  constructor() { this.kind = 'idb'; this.label = 'This browser'; }
  async open() {
    try { await navigator.storage?.persist?.(); } catch { /* best effort */ }
    rememberMode('idb');
  }
  async list() {
    const out = [];
    for (const r of await idbGetAll('entries')) { try { out.push(normalizeEntry(r)); } catch { /* skip */ } }
    return out;
  }
  save(entry) { return idbPut('entries', JSON.parse(JSON.stringify(entry))); }
  remove(id) { return idbDelete('entries', id); }
  async writeSpreadsheet() { return false; } // browser mode: download it instead
}

// ---------------- folder on this computer (File System Access API) ----------------
export class FsStore {
  constructor(dir) {
    this.kind = 'fs';
    this.dir = dir;
    this.label = `Folder “${dir.name}”`;
    this.queue = Promise.resolve();
  }

  /** Opens the folder picker. confirmRisky(message) → false cancels. */
  static async pick(confirmRisky) {
    const dir = await window.showDirectoryPicker({ id: 'product-workflow', mode: 'readwrite' });
    const risk = await FsStore.repoRisk(dir);
    if (risk && !(await confirmRisky(risk))) {
      const e = new Error('cancelled'); e.name = 'AbortError'; throw e;
    }
    const store = new FsStore(dir);
    await store.ensurePermission(true);
    await kv.set(HANDLE_KEY, dir);
    return store;
  }

  /** The saved folder from a previous visit, if any. */
  static async saved() {
    try { const h = await kv.get(HANDLE_KEY); return h ? new FsStore(h) : null; } catch { return null; }
  }

  // Browsers only let us look inside the chosen folder, so this catches a repository root
  // (or this app's own folder), not a subfolder of one.
  static async repoRisk(dir) {
    const has = async (name, kind) => {
      try { kind === 'dir' ? await dir.getDirectoryHandle(name) : await dir.getFileHandle(name); return true; } catch { return false; }
    };
    const isRepo = (await has('.git', 'dir')) || (await has('.git', 'file'));
    const isApp = (await has('sw.js', 'file')) && (await has('manifest.webmanifest', 'file'));
    if (!isRepo && !isApp) return '';
    return `“${dir.name}” looks like ${isRepo ? 'a git repository' : 'this app’s own folder'}.\n\n` +
      'If you save your ideas here and push it to GitHub, they could become PUBLIC. ' +
      'Pick a separate folder outside any repository (and outside OneDrive or Dropbox if it should stay on this computer).\n\n' +
      'Use this folder anyway?';
  }

  async permission() {
    return this.dir.queryPermission ? this.dir.queryPermission({ mode: 'readwrite' }) : 'granted';
  }

  /** request=true must run inside a click handler. */
  async ensurePermission(request = false) {
    let p = await this.permission();
    if (p !== 'granted' && request && this.dir.requestPermission) p = await this.dir.requestPermission({ mode: 'readwrite' });
    if (p !== 'granted') throw new Error('The browser needs permission to use the folder again');
  }

  async open() {
    await this.ensurePermission(false);
    this.sub = await this.dir.getDirectoryHandle(SUBDIR, { create: true });
    this.psub = await this.dir.getDirectoryHandle(PROBLEM_SUBDIR, { create: true });
    rememberMode('fs');
  }

  enqueue(fn) {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => {});
    return run;
  }

  async write(name, data, dir = this.sub) {
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    try { await w.write(data); } finally { await w.close(); }
  }

  async list() {
    const out = [];
    for (const [dir, kind] of [[this.sub, 'idea'], [this.psub, 'problem']]) {
      for await (const [name, h] of dir.entries()) {
        if (h.kind !== 'file' || !name.endsWith('.json')) continue;
        try { out.push(normalizeEntry({ kind, ...JSON.parse(await (await h.getFile()).text()) })); } catch { /* skip unreadable */ }
      }
    }
    return out;
  }

  save(entry) {
    const dir = entry.kind === 'problem' ? this.psub : this.sub;
    return this.enqueue(() => this.write(`${entry.id}.json`, JSON.stringify(entry, null, 2) + '\n', dir));
  }

  /** Keep product-ideas.xlsx in the chosen folder up to date. */
  writeSpreadsheet(bytes) {
    return this.enqueue(async () => { await this.write(SPREADSHEET_NAME, bytes, this.dir); return true; });
  }

  remove(id) {
    return this.enqueue(async () => {
      for (const dir of [this.sub, this.psub]) {
        try { await dir.removeEntry(`${id}.json`); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
      }
    });
  }
}

/**
 * Reopen whatever storage was set up on the landing page.
 * Returns { store } on success, { needsReconnect: FsStore } if the folder needs a click,
 * or {} when nothing has been set up yet.
 */
export async function reopenStore() {
  const mode = savedMode();
  if (mode === 'idb') { const s = new IdbStore(); await s.open(); return { store: s }; }
  if (mode === 'fs' && fsSupported()) {
    const s = await FsStore.saved();
    if (!s) return {};
    if ((await s.permission()) === 'granted') { await s.open(); return { store: s }; }
    return { needsReconnect: s };
  }
  return {};
}
