'use strict';
// Only static game code and assets are stored in Cache Storage. No sign-in
// pages, credentials or arbitrary responses are cached by this service worker.
const VERSION='xadrez-cotrim-shell-v3';
const scope=self.registration.scope;
const paths=['','style.css','engine.js','app.js','worker.js','pwa.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable.png','icons/apple-touch-icon.png','icons/favicon.png','fonts/chess-symbols.woff'];
const urls=paths.map(path=>new URL(path,scope).href);
const home=scope;
const scopeURL=new URL(scope);
const allowed=new Set(urls);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const responses=await Promise.all(urls.map(async url=>{
      const request=new Request(url,{cache:'reload',credentials:'same-origin'});
      const response=await fetch(request);
      const type=response.headers.get('content-type')||'';
      if(!response.ok || (response.url&&new URL(response.url).origin!==scopeURL.origin) || (url!==home && type.includes('text/html'))) throw new Error('Arquivo indisponível: '+new URL(url).pathname+' ('+response.status+'; '+type+')');
      if(url===home&&!((await response.clone().text()).includes('id="board"'))) throw new Error('A página do jogo ainda não está acessível.');
      // Store a normal response if the static host redirected to its canonical URL.
      if(response.redirected){
        const headers=new Headers(response.headers);
        headers.delete('content-encoding');headers.delete('content-length');
        return [url,new Response(await response.arrayBuffer(),{status:response.status,headers})];
      }
      return [url,response];
    }));
    const cache=await caches.open(VERSION);
    try{await Promise.all(responses.map(([url,response])=>cache.put(url,response)))}
    catch(error){await caches.delete(VERSION);throw error}
  })().catch(async error=>{
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of clients)client.postMessage({type:'CACHE_ERROR',message:String(error.message||error)});
    throw error;
  }));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('xadrez-cotrim-shell-')&&k!==VERSION).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==scopeURL.origin)return;
  if(request.mode==='navigate'&&(url.pathname===scopeURL.pathname||url.pathname===new URL('index.html',scope).pathname)){
    event.respondWith((async()=>{
      const cached=await caches.open(VERSION).then(c=>c.match(home));
      if(cached)return cached;
      return fetch(request);
    })());
    return;
  }
  // Static files may include cache-busting query parameters in future versions.
  url.search='';url.hash='';
  if(!allowed.has(url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(VERSION),cached=await cache.match(url.href);
    return cached||fetch(request);
  })());
});
