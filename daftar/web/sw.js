/* Daftar: offline shell worker (2026-12-24).
   Scope: the app folder only (/daftar/web/).

   Rules:
   - Only page navigations inside the app folder are handled.
   - Network first, always: a newer program is fetched whenever there is a connection.
   - The cache is used only when the network fails, so the program still opens with the data already on the device.
   - Nothing else is touched: the Drive API, the sync, the workbook and the backups go straight to the network
     and fail cleanly offline, exactly as they did before this file existed.
   - One cache, replaced whenever the program changes, and trimmed so it cannot grow. */
const CACHE = 'daftar-shell-v1';
const SCOPE = new URL('./', self.location.href).pathname;
const FALLBACKS = [SCOPE + 'bundle.html', SCOPE + 'index.html'];
const MAX = 8;

self.addEventListener('install', e => { e.waitUntil(self.skipWaiting()); });

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    } catch (_) {}
    try { await self.clients.claim(); } catch (_) {}
  })());
});

async function trim(c) {
  try {
    const keys = await c.keys();
    if (keys.length <= MAX) return;
    for (const req of keys.slice(0, keys.length - MAX)) { try { await c.delete(req); } catch (_) {} }
  } catch (_) {}
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode !== 'navigate') return;            /* fetch/xhr (Drive API, sync, workbook, backups): network only */
  let u; try { u = new URL(req.url); } catch (_) { return; }
  if (u.origin !== self.location.origin) return;
  if (u.pathname.indexOf(SCOPE) !== 0) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-store' });
      if (res && res.ok) {
        try { const c = await caches.open(CACHE); await c.put(req, res.clone()); await trim(c); } catch (_) {}
      }
      return res;
    } catch (err) {
      const c = await caches.open(CACHE);
      let hit = null;
      try { hit = await c.match(req, { ignoreSearch: true }); } catch (_) {}
      if (!hit) {
        for (const f of FALLBACKS) { try { hit = await c.match(f); if (hit) break; } catch (_) {} }
      }
      if (hit) return hit;
      throw err;
    }
  })());
});
