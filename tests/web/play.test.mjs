import { test } from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';

test('play a campaign level, collect three stars, purchase, advance and restore', async t => {
  const {page,act,shot,live}=await open(t);
  assert.equal(await page.locator('.region').count(),6);
  assert.equal(await page.locator('.level:enabled').count(),1);
  await act('next-zone');
  assert.match(await page.locator('.region[aria-pressed=true]').innerText(),/Frostline Lake/i);
  assert.equal(await page.locator('.level:enabled').count(),0);
  await act('prev-zone');
  await act('level');
  await page.waitForSelector('.brief');
  await page.keyboard.press('Space');
  await live();
  await page.keyboard.down('Shift');
  await page.waitForFunction(()=>hunt.hud[20]===1);
  await page.keyboard.up('Shift');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-card');
  await act('settings','#overlay');
  await act('toggle','dialog');
  await act('close','dialog');
  await act('resume');
  await live();
  for (let i=1;i<=9;i++) {
    await shot();
    await page.waitForFunction(i=>hunt.hud[8]>=i,i,{timeout:3200});
    if (i===1) {
      await page.keyboard.press('r');
      await page.waitForFunction(()=>hunt.hud[14] > 0);
    }
  }
  await page.waitForSelector('.result-card');
  assert.equal(await page.locator('.result-card .lit').count(),3);
  const earnings = await page.evaluate(()=>hunt.save[1]);
  assert.ok(earnings > 120);
  await act('shop');
  await act('upgrade','dialog');
  assert.equal(await page.evaluate(()=>hunt.save[1]),earnings-40);
  await page.click('dialog [data-action="weapon"][data-n="1"]');
  if (earnings >= 160) {
    await act('equip','dialog');
    assert.equal(await page.evaluate(()=>hunt.save[3]),1);
  }
  await act('close','dialog');
  await act('next');
  await page.waitForSelector('.brief');
  assert.equal(await page.evaluate(()=>hunt.hud[1]),1);
  await act('pause','#theater');
  await act('home');
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  assert.equal(await page.locator('.level:enabled').count(),2);
  assert.equal(await page.locator('#equipment .filled').count(),earnings>=160 ? 0 : 1);
  await page.click('#equipment [data-action="weapon"][data-n="0"]');
  assert.equal(await page.locator('#equipment .filled').count(),1);
  assert.equal(await page.locator('#balance').textContent(),String(earnings-(earnings>=160?160:40)));
});

test('phone controls and a live orientation change', async t => {
  const {page,act,shot,live}=await open(t,{phone:true,width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.tap('#nav-toggle');
  await page.tap('#links [href="#guide"]');
  assert.equal(await page.getAttribute('#nav-toggle','aria-expanded'),'false');
  await act('play','.instructions');
  await page.waitForSelector('.brief');
  await page.touchscreen.tap(185,390);
  await live();
  await shot();
  await page.waitForFunction(()=>hunt.hud[8]===1);
  await act('focus','#hud');
  await page.waitForFunction(()=>hunt.hud[20]===1);
  await page.setViewportSize({width:844,height:390});
  await page.waitForFunction(()=>document.querySelector('canvas').width > document.querySelector('canvas').height);
  await act('focus','#hud');
  await page.waitForFunction(()=>!hunt.hud[20]);
  await shot();
  await page.waitForFunction(()=>hunt.hud[8]===2);
  await act('pause','#theater');
  await act('retry');
  await page.waitForFunction(()=>hunt.phase===1 && hunt.hud[8]===0);
  await act('pause','#theater');
  await act('home');
  await page.waitForSelector('#theater',{state:'hidden'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),844);
});

test('unsupported VR offers browser play, sound persists, layout fits', async t => {
  const {page,act}=await open(t);
  await act('sound','#nav');
  assert.equal(await page.getAttribute('#nav .audio-switch','aria-label'),'Enable sound');
  await act('vr');
  await page.waitForSelector('[data-action="copy"]');
  assert.match(await page.innerText('dialog'),/Quest Browser/);
  await act('close','dialog');
  for (const [width,height] of [[320,568],[390,844],[600,800],[820,1180],[812,375],[1024,768],[1280,720],[2560,1080]]) {
    await page.setViewportSize({width,height});
    const fits = await page.evaluate(async()=>{
      await document.fonts.ready;
      const play = document.querySelector('.hero .actions').getBoundingClientRect();
      const title = document.querySelector('h1').getBoundingClientRect();
      const links = document.querySelector('.features').getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && title.top>0 && play.bottom < links.top &&
        links.bottom<=innerHeight && play.right<=innerWidth;
    });
    assert.ok(fits,'layout '+width+' by '+height);
  }
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  assert.equal(await page.getAttribute('#nav .audio-switch','aria-label'),'Enable sound');
});

test('a disabled graphics adapter gets a readable, dismissible error', async t => {
  const {page,act} = await open(t,{noGL:true});
  await act('play','.hero');
  await page.waitForSelector('dialog #error-message');
  assert.match(await page.innerText('dialog #error-message'),/WebGL 2/);
  await act('close','dialog');
  assert.equal(await page.isVisible('#theater'),false);
  assert.equal(await page.evaluate(()=>document.querySelector('#site').inert),false);
});
test('test fire lends a locked weapon and a chosen ground without spending coins', async t => {
  const {page,act,live,shot}=await open(t);
  await page.click('#equipment [data-action="weapon"][data-n="7"]');
  await page.selectOption('#equipment select','4');
  await act('practice','#equipment');
  await page.waitForSelector('.brief');
  assert.match(await page.innerText('.brief'),/Thunderhead/i);
  await page.keyboard.press('Space');
  await live();
  assert.equal(await page.evaluate(()=>hunt.hud[2]),4);
  assert.equal(await page.evaluate(()=>hunt.hud[28]),7);
  await shot();
  await page.waitForFunction(()=>hunt.hud[8] > 0);
  await page.waitForSelector('.result-card.trial',{timeout:42000});
  assert.equal(await page.evaluate(()=>hunt.save[11]+hunt.save[1]+hunt.save[3]),0);
  await act('next-gun');
  await page.waitForSelector('.brief');
  assert.match(await page.innerText('.brief'),/Old Faithful/i);
  await act('pause','#theater');
  await act('range-exit');
  assert.equal(await page.locator('#equipment [aria-pressed=true]').getAttribute('data-n'),'0');
  assert.equal(await page.locator('#equipment .range-select').inputValue(),'4');
  assert.equal(await page.evaluate(()=>hunt.save[2]),1);
});
