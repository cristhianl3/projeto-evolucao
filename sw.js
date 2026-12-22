const CACHE='evolucao-shell-646';
const ASSETS=['./busca-nutricional.js?v=646','./','./index.html','./manifest.webmanifest','./app-icon.svg','./assistente-evolucao.js?v=636','./sincronizacao.js?v=644','./exercise-positions-a.js','./exercise-positions-b.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('evolucao-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(new URL('./',self.location.href).pathname))return;
const allowed=ASSETS.some(a=>new URL(a,self.location.href).href===u.href);if(!allowed&&r.mode!=='navigate')return;
e.respondWith(fetch(r).then(res=>{if(res.ok&&allowed){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy));}return res;}).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(r))||(r.mode==='navigate'?await c.match('./index.html'):null)||Response.error();}));});