// T.O X app shell: fresh copy when online, last good copy when offline. build.txt is never cached (update banner needs the live value).
const C='tox-shell-2';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||/build\.txt$/.test(u.pathname))return;
  // Dec 19: always ask the server (no-cache = revalidate; an unchanged file comes back as a quick 304), so a plain reload
  // never shows an older page from the browser's 10-minute HTTP cache after a new deploy.
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{ if(r.ok){ const k=r.clone(); caches.open(C).then(c=>c.put(e.request,k)); } return r; }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())));
});
