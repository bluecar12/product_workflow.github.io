// Registers the offline service worker (same site only).
// On localhost it does the opposite: removes any service worker and its cache, so edits
// show up on a normal refresh while you work on the app locally.

const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  if (LOCAL) {
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {});
    return;
  }
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* offline mode unavailable */ });
}
