// T.O X field page: precache field.html, fresh copy when online, cached copy offline. Never touches /api/.
const C='tox-field-20261201-161912';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['field.html'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('tox-field-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.indexOf('/api/')>=0)return;
 e.respondWith(fetch(e.request).then(r=>{ if(r.ok){ const k=r.clone(); caches.open(C).then(c=>c.put(e.request,k)); } return r; }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error()))); });
