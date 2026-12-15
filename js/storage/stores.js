// Storage adapters. Both expose the same interface:
//   kind, label, list(), save(doc), remove(id), canWriteOutputs, writeOutput(name, data)
// Nothing here touches the network.

import { idbGetAll, idbPut, idbDelete, kv } from './idb.js';
import { normalizeDoc, DOC_SCHEMA } from '../engine/model.js';

export const fsSupported = () =>
  typeof window !== 'undefined' && 'showDirectoryPicker' in window && window.isSecureContext && window.self === window.top;

// ---------------- IndexedDB (fallback) ----------------
export class IdbStore {
  constructor() { this.kind = 'idb'; this.label = 'Browser storage'; this.canWriteOutputs = false; }
  async open() {
    // Ask the browser not to evict our data under storage pressure (best effort).
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch { /* ignore */ }
    return true;
  }
  async list() {
    const rows = await idbGetAll('docs');
    const docs = [];
    for (const r of rows) { try { docs.push(normalizeDoc(r)); } catch { /* skip corrupt */ } }
    return { docs, problems: [] };
  }
  async save(doc) { await idbPut('docs', JSON.parse(JSON.stringify(doc))); }
  async remove(id) { await idbDelete('docs', id); }
  async writeOutput() { return false; }
}

// ---------------- File System Access API (primary) ----------------
const HANDLE_KEY = 'dirHandle';
const WORKSPACE_FILE = 'workspace.json';

export async function getSavedDirHandle() {
  try { return (await kv.get(HANDLE_KEY)) || null; } catch { return null; }
}
export async function forgetDirHandle() { try { await kv.del(HANDLE_KEY); } catch { /* ignore */ } }

export class FsStore {
  constructor(dirHandle) {
    this.kind = 'fs';
    this.dir = dirHandle;
    this.label = `Folder: ${dirHandle.name}`;
    this.canWriteOutputs = true;
    this.queue = Promise.resolve();
  }

  /** Serialise writes so two saves never race on the same file. */
  enqueue(fn) {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => {});
    return run;
  }

  /**
   * Opens the folder picker. `confirmRisky(message)` is called when the chosen folder
   * looks like a git repository or this app's own source folder; return false to cancel.
   */
  static async pick(confirmRisky = () => true) {
    const dir = await window.showDirectoryPicker({ id: 'product-workflow', mode: 'readwrite' });
    const risk = await FsStore.repoRisk(dir);
    if (risk && !(await confirmRisky(risk))) {
      const err = new Error('Folder choice cancelled');
      err.name = 'AbortError';
      throw err;
    }
    const store = new FsStore(dir);
    await store.ensurePermission(true);
    await kv.set(HANDLE_KEY, dir);
    return store;
  }

  /**
   * Browsers only let us see inside the chosen folder, not its parents, so this detects a
   * repository root (or the app's own folder), not a subfolder of a repository.
   */
  static async repoRisk(dir) {
    const has = async (name, kind) => {
      try {
        if (kind === 'dir') await dir.getDirectoryHandle(name);
        else await dir.getFileHandle(name);
        return true;
      } catch { return false; }
    };
    const isRepo = (await has('.git', 'dir')) || (await has('.git', 'file'));
    const isAppFolder = (await has('sw.js', 'file')) && (await has('manifest.webmanifest', 'file'));
    if (!isRepo && !isAppFolder) return '';
    return `“${dir.name}” looks like ${isRepo ? 'a git repository' : 'this app’s own source folder'}.\n\n` +
      'If you save documents here and push it to GitHub, your data could become PUBLIC. ' +
      'The safest choice is a separate folder outside any repository (and outside OneDrive/Dropbox if you want it to stay on this computer).\n\n' +
      'Use this folder anyway?';
  }

  async permission() {
    if (!this.dir.queryPermission) return 'granted';
    return this.dir.queryPermission({ mode: 'readwrite' });
  }

  /** request=true must be called from a user gesture. */
  async ensurePermission(request = false) {
    let p = await this.permission();
    if (p !== 'granted' && request && this.dir.requestPermission) p = await this.dir.requestPermission({ mode: 'readwrite' });
    if (p !== 'granted') throw new Error('Permission to the folder was not granted');
    return true;
  }

  async open() {
    await this.ensurePermission(false);
    this.docsDir = await this.dir.getDirectoryHandle('documents', { create: true });
    // Write a small marker describing the workspace format (no personal data).
    try {
      await this.dir.getFileHandle(WORKSPACE_FILE);
    } catch {
      await this.writeFile(this.dir, WORKSPACE_FILE, JSON.stringify({
        app: 'Product Workflow', format: DOC_SCHEMA,
        note: 'Each file in documents/ is one document (plain JSON). Rendered output goes to output/.',
        createdAt: new Date().toISOString(),
      }, null, 2) + '\n');
    }
    return true;
  }

  async writeFile(dirHandle, name, data) {
    const fh = await dirHandle.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    try { await w.write(data); } finally { await w.close(); }
  }

  async list() {
    const docs = [];
    const problems = [];
    for await (const [name, handle] of this.docsDir.entries()) {
      if (handle.kind !== 'file' || !name.endsWith('.json')) continue;
      try {
        const file = await handle.getFile();
        const doc = normalizeDoc(JSON.parse(await file.text()));
        if (`${doc.id}.json` !== name) problems.push(`${name}: id "${doc.id}" does not match its file name (loaded anyway)`);
        docs.push(doc);
      } catch (e) {
        problems.push(`${name}: ${e.message}`);
      }
    }
    return { docs, problems };
  }

  save(doc) {
    return this.enqueue(() => this.writeFile(this.docsDir, `${doc.id}.json`, JSON.stringify(doc, null, 2) + '\n'));
  }

  remove(id) {
    return this.enqueue(async () => {
      try { await this.docsDir.removeEntry(`${id}.json`); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    });
  }

  writeOutput(name, data) {
    return this.enqueue(async () => {
      const out = await this.dir.getDirectoryHandle('output', { create: true });
      await this.writeFile(out, name, data);
      return true;
    });
  }
}
