// Build the flat-screen wardrobe pictures with a close camera on the actual
// Blood models. The website never needs a second WebGL context for the shop.
import {chromium} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
import {serve} from './serve.mjs';

const server=await serve();
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage();
  await page.route('**/camera',route=>route.fulfill({contentType:'text/html',body:'<canvas width="768" height="416"></canvas>'}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/camera');
  const portraits=await page.evaluate(async()=>{
    const {Hunt,flatView,ZONES}=await import('/js/game.js');
    const {createGLRenderer}=await import('/host/gl/renderer.js');
    const {IN_HEAD,IN_VIEWS}=await import('/host/abi.js');
    const canvas=document.querySelector('canvas');
    const h=await Hunt.load(), x=h.x, r=await createGLRenderer(canvas);
    const profile=[...h.save];
    profile.fill(3,172);
    if (!h.restore(profile)) throw Error('Invalid test profile');
    const screens=[];
    const aspect=canvas.width/canvas.height;
    const yaw=.28, c=Math.cos(yaw), s=Math.sin(yaw);
    const px=-1.04+s*1.1, py=1.105, pz=-2.78+c*1.1;
    for (const [look,zone] of [0,1,5,11,17,16].entries()) {
      if (!h.action('style',look+1)) throw Error('Look unavailable');
      h.action('start',zone*6);
      h.action('home');
      const sky=await createImageBitmap(await (await fetch('/assets/art/'+ZONES[zone]+'.webp')).blob());
      r.setTexture(2,sky);
      for (let i=0;i<36;i++) {
        flatView(x.input,aspect);
        x.input[0]=i/60; x.input[1]=1/60;
        x.input.set([px,py,pz,0,Math.sin(yaw/2),0,Math.cos(yaw/2)],IN_HEAD);
        x.input.set([c,0,s,0, 0,1,0,0, -s,0,c,0, -c*px+s*pz,-py,-s*px-c*pz,1],IN_VIEWS);
        x.input[IN_VIEWS+16]=2.32/aspect;
        x.input[IN_VIEWS+21]=2.32;
        x.frame();
        x.sync(r);
        h.read();
      }
      r.prepare(x);
      await r.ready();
      r.begin(x);
      r.drawFlat(x);
      if (r.gl.getError()) throw Error('Cannot render portrait');
      screens.push(canvas.toDataURL('image/webp',.93).split(',')[1]);
      sky.close();
    }
    // Use the first bird at each practice ground and move the camera
    // with it for the portrait. The flight, joint poses and lighting come
    // from normal gameplay.
    for (const [act,{zone}] of h.legends.entries()) {
      h.action('home');
      h.action('practice',zone*h.guns.length);
      h.action('skip');
      const sky=await createImageBitmap(await (await fetch('/assets/art/'+ZONES[zone]+'.webp')).blob());
      r.setTexture(2,sky);
      const last=[96,78,88][act];
      for(let i=0;i<=last;i++) {
        if (i===last) h.action('pause');
        flatView(x.input,aspect);
        x.input[0]=i/60; x.input[1]=1/60;
        const [px,py,pz]=h.hud.slice(42,45);
        const top=py+.42, back=pz+4.15;
        x.input.set([px,top,back,0,0,0,1],IN_HEAD);
        x.input.set([1,0,0,0, 0,1,0,0, 0,0,1,0, -px,-top,-back,1],IN_VIEWS);
        x.input[IN_VIEWS+16]=2.18/aspect;
        x.input[IN_VIEWS+21]=2.18;
        x.frame();
        x.sync(r);
        h.read();
      }
      if (h.hud[39]!==h.legends[act].armour) throw Error('Legend did not arrive');
      await r.ready();
      r.begin(x);
      r.drawFlat(x);
      if (r.gl.getError()) throw Error('Cannot render legend');
      screens.push(canvas.toDataURL('image/webp',.93).split(',')[1]);
      sky.close();
    }
    return screens;
  });
  for (const [i,data] of portraits.entries()) {
    const name = i<6 ? 'fox-'+i : 'legend-'+(i-6);
    const file = new URL(`../docs/assets/art/${name}.webp`,import.meta.url);
    await writeFile(file,Buffer.from(data,'base64'));
    console.log(file.pathname);
  }
} finally {
  await browser.close();
  server.close();
}
