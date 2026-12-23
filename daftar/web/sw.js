/* Daftar service worker: keeps the app usable offline after the first online open.
   Network first (3.5s), cache fallback. Only touches /daftar/ on this origin. */
const CACHE='daftar-sw-v1';
const ASSETS=['/daftar/web/bundle.html','/daftar/web/act5.html','/daftar/web/','/daftar/config.json','/daftar/act5.json','/daftar/version.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(ASSETS.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim())});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.indexOf('/daftar/')!==0)return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    try{
      const r=await Promise.race([fetch(e.request),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),3500))]);
      if(r&&r.ok){c.put(e.request,r.clone());return r}
      throw new Error('bad');
    }catch(err){
      const m=await c.match(e.request,{ignoreSearch:true});
      if(m)return m;
      return new Response('',{status:504,statusText:'offline'});
    }
  })());
});
