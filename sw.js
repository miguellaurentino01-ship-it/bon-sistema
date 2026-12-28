// Só os arquivos do site ficam aqui. Dados e login nunca passam por este arquivo
const V="bon-199b0f84a09e",F=["./","app.webmanifest","config.js","estilo.css","icone-180.png","icone-192.png","icone-512.png","inter.woff2","nucleo.js","nuvem.js","tela.js"];
addEventListener("install",e=>{skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:"reload"})))))});
addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("bon-")&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;e.respondWith(caches.open(V).then(async c=>(await c.match(e.request.mode==="navigate"?"./":e.request,{ignoreSearch:true}))||fetch(e.request)))});
