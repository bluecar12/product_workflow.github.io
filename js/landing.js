// Landing page: set up local storage, then go to the questionnaire.

import { h, toast } from './util.js';
import { FsStore, IdbStore, fsSupported, reopenStore } from './storage/stores.js';
import { registerServiceWorker } from './sw-register.js';

const NEXT = 'questionnaire.html';
const $ = id => document.getElementById(id);

async function chooseFolder() {
  try {
    const store = await FsStore.pick(msg => confirm(msg));
    await store.open();
    location.href = NEXT;
  } catch (e) {
    if (e.name !== 'AbortError') toast(`Couldn’t use that folder: ${e.message}`, 'error', 6000);
  }
}

async function chooseBrowser() {
  try {
    await new IdbStore().open();
    location.href = NEXT;
  } catch (e) {
    toast(`Browser storage isn’t available: ${e.message}`, 'error', 6000);
  }
}

function showStatus(text, actions) {
  const s = $('status');
  s.replaceChildren(h('p', { class: 'status-line' }, text), h('div', { class: 'row' }, actions));
  s.hidden = false;
  $('setup').querySelector('h2').textContent = 'Or switch to a different place';
}

async function init() {
  registerServiceWorker();
  if (!fsSupported()) {
    $('btn-folder').disabled = true;
    $('folder-unsupported').hidden = false;
  }
  $('btn-folder').addEventListener('click', chooseFolder);
  $('btn-browser').addEventListener('click', chooseBrowser);

  try {
    const r = await reopenStore();
    if (r.store) {
      showStatus(`✔ You’re set up. Ideas are saved in: ${r.store.label}.`, [
        h('a', { class: 'btn primary', href: `${NEXT}#backlog` }, 'Find a new problem →'),
        h('a', { class: 'btn primary', href: `${NEXT}#new` }, 'Evaluate a problem I have →'),
        h('a', { class: 'btn', href: NEXT }, 'Continue where I left off'),
      ]);
    } else if (r.needsReconnect) {
      showStatus(`Your browser needs permission to use “${r.needsReconnect.dir.name}” again.`, [
        h('button', {
          class: 'btn primary', type: 'button', onclick: async () => {
            try { await r.needsReconnect.ensurePermission(true); await r.needsReconnect.open(); location.href = NEXT; }
            catch (e) { toast(e.message, 'error', 6000); }
          },
        }, `Reconnect “${r.needsReconnect.dir.name}”`),
      ]);
    }
  } catch (e) {
    toast(`Couldn’t reopen your storage: ${e.message}`, 'error', 6000);
  }
}

init();
