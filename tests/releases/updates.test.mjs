import {test} from 'node:test';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {serve} from '../../tools/serve.mjs';

test('a bad release leaves the current game intact and a good one waits for open tabs',async t=>{
  const server=await serve();
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  t.after(async()=>{await browser.close();server.close()});
  const context=await browser.newContext();
  const page=await context.newPage();
  const url='http://127.0.0.1:'+server.address().port+'/blood-hunt/';
  // Version one has a mismatched stylesheet. Version two publishes it
  // with its matching integrity hash. The working tree stays untouched.
  const serveStatic=server.listeners('request')[0];
  const js=readFileSync('docs/offline-files.js','utf8');
  const css=readFileSync('docs/game.css','utf8')+'\n/* New game */';
  let phase=0;
  server.off('request',serveStatic);
  server.on('request',(req,res)=>{
    if (phase && req.url.endsWith('/offline-files.js')) {
      res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-cache'});
      return res.end(js+'\nself.release.version="v'+phase+'";'+(phase===2?'self.release.files["game.css"]="sha256-'+createHash('sha256').update(css).digest('base64')+'";':''));
    }
    if (phase && req.url.endsWith('/game.css')) {
      res.writeHead(200,{'content-type':'text/css','cache-control':'no-cache'});
      return res.end(css);
    }
    serveStatic(req,res);
  });
  const update=()=>page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration();
    const done=new Promise((resolve,reject)=>{
      reg.addEventListener('updatefound',()=>{
        const pending=reg.installing;
        pending.addEventListener('statechange',()=>{
          if (['installed','redundant','activated'].includes(pending.state)) resolve(pending.state);
        });
      },{once:true});
      setTimeout(()=>reject(new Error('update timeout')),15000);
    });
    await reg.update();
    return done;
  });
  const marker=p=>p.evaluate(async()=>(await (await fetch('game.css')).text()).includes('/* New game */'));
  await page.goto(url);
  await page.click('#guide [data-action="offline"]');
  await page.click('[data-action="offline-save"]');
  await page.waitForSelector('.offline-link[data-mode="ready"]');
  const first=await page.evaluate(()=>caches.keys());
  assert.equal(first.length,1);
  phase=1;
  assert.equal(await update(),'redundant');
  assert.deepEqual(await page.evaluate(()=>caches.keys()),first);
  assert.equal(await marker(page),false);
  phase=2;
  assert.equal(await update(),'installed');
  assert.equal(await marker(page),false);
  assert.equal(await page.evaluate(async()=>(await caches.keys()).length),2);
  await page.close();
  const fresh=await context.newPage();
  await context.setOffline(true);
  await fresh.goto(url);
  await fresh.waitForSelector('.offline-link[data-mode="ready"]');
  assert.equal(await marker(fresh),true);
  assert.equal(await fresh.evaluate(async()=>(await caches.keys()).length),1);
});
