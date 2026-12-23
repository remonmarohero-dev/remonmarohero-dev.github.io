/* Daftar: self-destruct worker.
   The per-screen links build (20261223j) registered a service worker. That feature was reverted.
   This file replaces the old worker so an already-registered device cleans itself up:
   it drops every cache, unregisters itself and never intercepts a request again. */
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    try{const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}catch(_){}
    try{await self.registration.unregister()}catch(_){}
    try{const cs=await self.clients.matchAll({type:'window'});cs.forEach(c=>{try{c.navigate(c.url)}catch(_){}})}catch(_){}
  })());
});
self.addEventListener('fetch',()=>{ /* never serve from cache again */ });
