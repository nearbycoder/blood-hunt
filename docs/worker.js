// Only registered when the player requests a copy for offline play.
importScripts('./offline-files.js');

const root=self.registration.scope;
const prefix='blood-hunt:'+root+':';
const cacheName=prefix+self.release.version;
const paths=new Map(Object.entries(self.release.files).map(([path,integrity])=>
  [new URL(path,root).href,integrity]));
const index=new URL('index.html',root).href;

async function install() {
  const previous=(await caches.keys()).some(key=>key.startsWith(prefix) && key!==cacheName);
  const cache=await caches.open(cacheName);
  try {
    // addAll commits as a unit. A deployment happening during download must
    // never leave a player with mismatched Blood code, UI and game data.
    const requests=Array.from(paths,([url,integrity])=>new Request(url,{cache:'reload',integrity}));
    await cache.addAll(requests);
    if (!previous) await self.skipWaiting();
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}

self.addEventListener('install',event=>event.waitUntil(install()));

// A tab can still be controlled after removing an offline copy. Registering
// the identical worker in that tab can reuse it without a new install event.
let restoring;
self.addEventListener('message',event=>{
  const port=event.ports[0];
  if (event.data!=='restore' || !port || !event.source?.url?.startsWith(root)) return;
  event.waitUntil((async()=>{
    try {
      if (!await caches.match(index,{cacheName})) {
        restoring ??= install().finally(()=>{restoring=null;});
        await restoring;
      }
      port.postMessage(true);
    } catch { port.postMessage(false); }
  })());
});

// An upgrade waits for open game tabs to close. The previous release remains
// available during play and if the new download is interrupted.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const old=(await caches.keys()).filter(key=>key.startsWith(prefix) && key!==cacheName);
  await Promise.all(old.map(key=>caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
  const {request}=event;
  if (request.method!=='GET' || request.headers.has('range')) return;
  const url=new URL(request.url);
  url.search=url.hash='';
  const key=url.href===root ? index : url.href;
  if (!paths.has(key)) return;
  event.respondWith(caches.match(key,{cacheName}).then(response=>response || fetch(request)));
});
