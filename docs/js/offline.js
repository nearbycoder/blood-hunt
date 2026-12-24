// The online game never registers a worker or downloads the full collection
// until the player asks. Each fork has its own origin + path namespace.
const root=new URL('../',import.meta.url).href;
const script=new URL('worker.js',root).href;
const prefix='blood-hunt:'+root+':';

async function registration() {
  const reg=await navigator.serviceWorker.getRegistration(root);
  if (!reg || reg.scope!==root) return null;
  for (const worker of [reg.installing,reg.waiting,reg.active]) {
    if (worker && worker.scriptURL!==script) throw Error('This URL has another service worker.');
  }
  return reg;
}

async function copies() {
  return (await caches.keys()).filter(key=>key.startsWith(prefix));
}

async function hasCopy() {
  const reg=await registration();
  if (!reg?.active) return false;
  for (const cacheName of await copies()) {
    if (await caches.match(new URL('index.html',root),{cacheName})) return true;
  }
  return false;
}

function installed(worker) {
  return new Promise((resolve,reject)=>{
    const check=()=>{
      if (!['activated','redundant'].includes(worker.state)) return;
      worker.removeEventListener('statechange',check);
      if (worker.state==='activated') resolve();
      else reject(Error('Download interrupted.'));
    };
    worker.addEventListener('statechange',check);
    check();
  });
}

function restoreFiles(worker) {
  return new Promise((resolve,reject)=>{
    const {port1,port2}=new MessageChannel();
    const finish=ok=>{
      clearTimeout(timer);
      port1.close();
      if (ok) resolve();
      else reject(Error('Cannot restore offline files.'));
    };
    const timer=setTimeout(()=>finish(false),120000);
    port1.onmessage=event=>finish(event.data);
    worker.postMessage('restore',[port2]);
  });
}

export class Offline {
  mode='hidden';

  constructor(onChange) { this.onChange=onChange; }

  set(mode) {
    this.mode=mode;
    this.onChange(mode);
  }

  async check() {
    if (!isSecureContext || !('serviceWorker' in navigator) || !('caches' in window)) return;
    try {
      const reg=await registration();
      if (reg?.installing && !reg.active) {
        this.set('saving');
        await installed(reg.installing);
      }
      this.set(await hasCopy() ? 'ready' : 'available');
    } catch { this.set('hidden'); }
  }

  async save() {
    if (!['available','retry'].includes(this.mode)) return;
    this.set('saving');
    try {
      if (!await hasCopy()) {
        const reg=await navigator.serviceWorker.register(script,{scope:root,updateViaCache:'none'});
        const worker=reg.installing || reg.waiting || reg.active;
        await installed(worker);
        if (!await hasCopy()) await restoreFiles(worker);
      }
      this.set('ready');
    } catch { this.set('retry'); }
  }

  async remove() {
    if (this.mode!=='ready') return;
    this.set('removing');
    try {
      const reg=await registration();
      if (reg) await reg.unregister();
      await Promise.all((await copies()).map(key=>caches.delete(key)));
      this.set('available');
    } catch { this.set('ready'); }
  }
}
