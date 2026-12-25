/* Daftar: offline entry worker for the short launch page (/w/).
   Scope: the whole site, because the launcher / and the short page /w/ live outside the app folder.

   It only handles page loads for /w/ and for the app folder /daftar/web/:
   - network first, so a new build always arrives when there is a connection;
   - when the network fails it serves the saved launcher / or the saved /w/ page, both of which land on the saved app.
   Nothing else is touched. One cache, replaced on every program change, trimmed so it cannot grow. */
const CACHE = 'daftar-w-v2';
const SHELL = ['/', '/index.html', '/w/', '/w/index.html', '/daftar/web/bundle.html', '/daftar/web/index.html'];
const MAX = 8;

function ours(p) {
  return p === '/' || p === '/index.html' || p === '/w' || p === '/w/' || p === '/w/index.html' || p.indexOf('/daftar/web/') === 0;
}

async function fill() {
  const c = await caches.open(CACHE);
  for (const u of SHELL) { try { await c.add(new Request(u, { cache: 'no-store' })); } catch (_) {} }
  await trim(c);
}

async function trim(c) {
  try {
    const keys = await c.keys();
    if (keys.length <= MAX) return;
    for (const req of keys.slice(0, keys.length - MAX)) { try { await c.delete(req); } catch (_) {} }
  } catch (_) {}
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try { await fill(); } catch (_) {}
    try { await self.skipWaiting(); } catch (_) {}
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k !== CACHE && k.indexOf('daftar-w-') === 0).map(k => caches.delete(k)));
    } catch (_) {}
    try { await self.clients.claim(); } catch (_) {}
    try { await fill(); } catch (_) {}
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode !== 'navigate') return;
  let u; try { u = new URL(req.url); } catch (_) { return; }
  if (u.origin !== self.location.origin) return;
  if (!ours(u.pathname)) return;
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
      if (!hit) { try { hit = await c.match('/w/'); } catch (_) {} }
      if (!hit) { try { hit = await c.match('/daftar/web/bundle.html'); } catch (_) {} }
      if (hit) return hit;
      throw err;
    }
  })());
});
