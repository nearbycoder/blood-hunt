import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open,observeSound} from './browser.mjs';

const waitMode=(page,mode)=>page.waitForSelector('#guide .offline-link[data-mode="'+mode+'"]',{timeout:60000});
const readSave=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('blood-hunt/v2')));

test('an optional download works from a new offline tab and can be removed without losing saves',async t=>{
  const profile=Array(280).fill(0);
  profile.splice(0,13,2,278,1,0,0,1,1,1,0,0,3100,57,9);
  profile[172]=3;
  const {page,act}=await open(t,{phone:true,width:320,height:568,profile});
  const url=page.url(), context=page.context();
  await waitMode(page,'available');
  assert.equal(await page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())),false);
  await page.evaluate(()=>caches.open('unrelated-app').then(()=>true));
  await act('offline','#guide');
  assert.ok(await page.locator('dialog').evaluate(d=>d.scrollWidth===d.clientWidth));
  await act('offline-save','dialog');
  await waitMode(page,'ready');
  const keys=await page.evaluate(async()=>{
    const name=(await caches.keys()).find(key=>key.startsWith('blood-hunt:'));
    return (await (await caches.open(name)).keys()).map(r=>r.url);
  });
  assert.equal(keys.filter(url=>url.endsWith('.mp3')).length,64);
  assert.ok(keys.some(url=>url.endsWith('/hunt.wasm')));
  // Close the download tab. All network access is off before the new
  // document, game code or level textures can load.
  const offline=await context.newPage();
  const errors=[];
  offline.on('pageerror',err=>errors.push(err.message));
  offline.on('requestfailed',r=>errors.push(r.url()));
  await page.close();
  await context.setOffline(true);
  await offline.goto(new URL('#legends',url).href);
  await offline.waitForSelector('html[data-loaded]');
  await waitMode(offline,'ready');
  assert.equal(await offline.evaluate(()=>navigator.onLine),false);
  const count=await offline.evaluate(async()=>{
    const {ZONES}=await import('./js/game.js');
    let loaded=0;
    for (const zone of ZONES) {
      const bitmap=await createImageBitmap(await (await fetch('assets/art/'+zone+'.webp')).blob());
      if (bitmap.width>=1800) loaded++;
      bitmap.close();
    }
    return loaded;
  });
  assert.equal(count,18);
  await observeSound(offline);
  await offline.tap('#legends [data-n="2"]');
  await offline.waitForSelector('.legend-boss');
  await offline.waitForFunction(()=>clips.includes('guide-moon-reaver') && peak()>.01);
  assert.equal(await offline.evaluate(()=>mix.failed.size),0);
  const xy=await offline.evaluate(async()=>{
    const {hunt}=await import('./js/main.js');
    const {project}=await import('./js/game.js');
    while (hunt.hud[45]<.85) await new Promise(requestAnimationFrame);
    const [x,y]=project(hunt.x.input,...hunt.hud.slice(42,45));
    return [(1+x)*innerWidth/2,(1-y)*innerHeight/2];
  });
  await offline.touchscreen.tap(...xy);
  await offline.waitForFunction(()=>document.querySelectorAll('.legend-boss .lit').length===6);
  await offline.tap('#hud [data-action="pause"]');
  await offline.tap('#overlay [data-action="settings"]');
  await offline.tap('dialog [data-action="offline"]');
  await offline.tap('dialog [data-action="offline-confirm"]');
  await context.setOffline(false);
  await offline.tap('dialog [data-action="offline-remove"]');
  await waitMode(offline,'available');
  assert.deepEqual(await offline.evaluate(()=>caches.keys()),['unrelated-app']);
  assert.deepEqual(await readSave(offline),profile);
  await offline.tap('dialog [data-action="offline-save"]');
  await waitMode(offline,'ready');
  assert.deepEqual(await readSave(offline),profile);
  assert.deepEqual(errors,[]);
});

test('a missing file prevents an incomplete download and retry works without a reload',async t=>{
  const {page,act}=await open(t);
  const pattern='**/art/starfall.webp';
  let dropped=0;
  await page.context().route(pattern,route=>{dropped++;return route.abort();});
  await act('offline','#guide');
  await act('offline-save','dialog');
  await waitMode(page,'retry');
  assert.ok(dropped>0);
  assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
  assert.match(await page.locator('dialog h2').textContent(),/interrupted/i);
  await page.context().unroute(pattern);
  await act('offline-save','dialog');
  await waitMode(page,'ready');
  assert.equal(await page.evaluate(async()=>(await caches.keys()).length),1);
});
