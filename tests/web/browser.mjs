import {chromium,firefox,webkit} from 'playwright-core';
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {serve} from '../../tools/serve.mjs';

const iwer = new URL('../../node_modules/iwer/build/iwer.min.js',import.meta.url);

// Observe the game's own unlocked context. Tap the audio going to the real
// destination, after compression, without adding another audible connection.
export const observeSound = page => page.evaluate(async()=>{
  const {Sound}=await import('./js/sound.js');
  const connect=AudioNode.prototype.connect, source=Sound.prototype.source;
  window.clips=[];
  AudioNode.prototype.connect=function(to,...args) {
    if (to===this.context.destination) {
      const meter=this.context.createAnalyser();
      meter.fftSize=2048;
      const data=new Float32Array(meter.fftSize);
      connect.call(this,meter);
      window.peak=()=>{
        meter.getFloatTimeDomainData(data);
        let high=0;
        for (const v of data) high=Math.max(high,Math.abs(v));
        return high;
      };
      AudioNode.prototype.connect=connect;
    }
    return connect.call(this,to,...args);
  };
  Sound.prototype.source=function(buffer,...args) {
    window.mix=this;
    const node=source.call(this,buffer,...args);
    if (!args[3]) clips.push([...this.buffers].find(([,b])=>buffer===b)[0]);
    return node;
  };
});

export async function open(t,{width=1280,height=760,phone=false,headset=false,noGL=false,watchGrounds=false,profile=null}={}) {
  const server = process.env.HUNT_URL ? null : await serve();
  const url = process.env.HUNT_URL || 'http://127.0.0.1:' + server.address().port + '/blood-hunt/';
  const args = ['--enable-unsafe-swiftshader'];
  if (process.env.SOFTWARE) args.push('--use-gl=angle','--use-angle=swiftshader');
  const engine = {chromium,firefox,webkit}[process.env.HUNT_BROWSER || 'chromium'];
  const launch = engine === chromium ? {channel:process.env.CHROME_CHANNEL || 'chrome',args} : {};
  let browser, data;
  const errors=[];
  t.after(async () => {
    await browser?.close();
    server?.close();
    if (data) rmSync(data,{recursive:true,force:true});
    assert.deepEqual(errors,[]);
  });
  assert.ok(engine,'HUNT_BROWSER must be chromium, firefox or webkit');
  // Keep headless Firefox away from the desktop app's profile directory.
  if (engine===firefox) {
    data=mkdtempSync(join(tmpdir(),'blood-hunt-'));
    const app=join(data,'app'), local=join(data,'local');
    mkdirSync(app);
    mkdirSync(local);
    launch.env={...process.env,MOZ_APP_DATA:app,MOZ_LOCAL_APP_DATA:local};
  }
  browser=await engine.launch({headless:true,...launch});
  const context = await browser.newContext({
    viewport:{width,height}, deviceScaleFactor:process.env.SOFTWARE ? .3 : 1,
    hasTouch:phone, isMobile:phone && engine!==firefox,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{ if (r.status() >= 400) errors.push(r.status()+' '+r.url()); });
  page.on('console',m=>{ if (m.type()==='error' && !noGL) errors.push(m.text()); });
  if (profile) await page.addInitScript(({origin,profile})=>{
    if (location.origin===origin && localStorage.getItem('blood-hunt/v2')===null)
      localStorage.setItem('blood-hunt/v2',JSON.stringify(profile));
  },{origin:new URL(url).origin,profile});
  if (noGL) await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(mode,...args) {
      return mode === 'webgl2' ? null : context.call(this,mode,...args);
    };
  });
  if (watchGrounds) await page.addInitScript(() => {
    window.lakes = [];
    const decode = window.createImageBitmap;
    window.createImageBitmap = async function(...args) {
      const picture = await decode.call(this,...args);
      if (picture.width >= 1800 && picture.height < 900) window.lakes.push(picture);
      return picture;
    };
  });
  if (headset) await page.addInitScript({content:readFileSync(iwer,'utf8')+`;
    window.headset=new IWER.XRDevice(IWER.metaQuest3);
    headset.stereoEnabled=true;
    headset.installRuntime({forceInstall:true});
    headset.position.set(0,1.22,0);
    headset.controllers.right.position.set(0.22,0.98,-0.36);
    headset.controllers.right.quaternion.set(0,0,0,1);
  `});
  await page.goto(url);
  await page.waitForSelector('html[data-loaded]');
  // Only automation pages get globals. Read positions through the same
  // exported state as the score popup, and shoot via browser input.
  await page.evaluate(async () => {
    window.hunt = (await import('./js/main.js')).hunt;
    const {project} = await import('./js/game.js');
    window.target = () => {
      const d=hunt.hud;
      for (let i=40;i<160;i+=10) {
        if (d[i]!==1 || d[i+5]<.7 || d[14] || !d[12]) continue;
        const [x,y]=project(hunt.x.input,...d.slice(i+2,i+5));
        if (Math.abs(x)<.94 && Math.abs(y)<.68)
          return [(1+x)*innerWidth/2,(1-y)*innerHeight/2];
      }
      return false;
    };
  });
  const locate = (action,scope='')=>page.locator(scope+' [data-action="'+action+'"]').first();
  const act = (action,scope='')=>locate(action,scope)[phone ? 'tap' : 'click']();
  const live = () => page.waitForFunction(()=>hunt.phase===2);
  const shot = async () => {
    const handle = await page.waitForFunction(()=>window.target(),null,{timeout:8000});
    const [x,y] = await handle.jsonValue();
    await handle.dispose();
    if (phone) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
  };
  return {page,locate,act,live,shot};
}
