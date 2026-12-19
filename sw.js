'use strict';
importScripts('./pwa-assets.js');
const scope=self.registration.scope;
const cacheName='arena-pwa:'+new URL(scope).pathname;
const url=file=>new URL(file,scope).href;
const files=Object.keys(ASSETS);
const key=file=>url(file)+'?asset='+ASSETS[file];
const allowed=new Set(files.map(key));
const core=files.filter(file=>!file.startsWith('runtime/')&&!file.startsWith('static/card_images/')&&!file.startsWith('rivals/cards/'));
const pending=new Map();
async function load(cache,file){
  const entry=key(file);
  const cached=await cache.match(entry);
  if(cached)return cached;
  if(!pending.has(file)){
    const job=(async()=>{
      const response=await fetch(url(file),{cache:'no-cache',redirect:'error'});
      if(response.status!==200||(!file.endsWith('.html')&&response.headers.get('Content-Type')?.includes('text/html')))throw Error('invalid asset');
      await cache.put(entry,response.clone());
      return response;
    })().finally(()=>pending.delete(file));
    pending.set(file,job);
  }
  return (await pending.get(file)).clone();
}
async function saved(cache){
  return new Set((await cache.keys()).map(r=>r.url).filter(k=>allowed.has(k)));
}
async function batch(cache,list,progress){
  let cursor=0,failed=0;
  async function run(){
    while(cursor<list.length){
      const file=list[cursor++];
      try{await load(cache,file);progress?.()}
      catch{failed++;if(failed>3)return}
    }
  }
  await Promise.all(Array.from({length:6},run));
  if(failed)throw Error('incomplete download');
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  const stored=await saved(cache);
  // On update retain a previously complete offline installation. Never activate mid-game.
  const previous=await cache.match(url('.offline-ready'));
  await batch(cache,(previous?files:core).filter(file=>!stored.has(key(file))));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  for(const request of await cache.keys()){
    if(request.url!==url('.offline-ready')&&!allowed.has(request.url))await cache.delete(request);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET'||!r.url.startsWith(scope)||r.headers.has('range'))return;
  let file=r.url.slice(scope.length).split('?')[0];
  if(!file||file.endsWith('/'))file+='index.html';
  if(!Object.hasOwn(ASSETS,file))return;
  event.respondWith((async()=>{
    try{return await load(await caches.open(cacheName),file)}
    catch{return fetch(r)}
  })());
});
let download;
const listeners=new Set();
function notify(count,phase){
  for(const port of listeners)port.postMessage({count,total:files.length,phase,mb:SIZE_MB});
}
async function fetchAll(cache){
  try{
    const have=await saved(cache);
    let count=have.size;
    notify(count,'saving');
    await batch(cache,files.filter(file=>!have.has(key(file))),()=>{
      count++;
      if(count%4===0)notify(count,'saving');
    });
    if((await saved(cache)).size!==files.length)throw Error('incomplete');
    await cache.put(url('.offline-ready'),new Response('ready'));
    notify(files.length,'ready');
  }catch{
    notify((await saved(cache)).size,'error');
  }finally{listeners.clear();download=null}
}
self.addEventListener('message',event=>{
  const port=event.ports[0],action=event.data;
  if(!port||!['info','save'].includes(action)||!event.source?.url.startsWith(scope))return;
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    if(action==='save'||download){
      listeners.add(port);
      if(!download)download=fetchAll(cache);
      await download;return;
    }
    const count=(await saved(cache)).size;
    port.postMessage({count,total:files.length,phase:count===files.length?'ready':'idle',mb:SIZE_MB});
  })().catch(()=>port.postMessage({phase:'error'})));
});
