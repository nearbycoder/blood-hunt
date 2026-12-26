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
    if (i===3) assert.equal(await page.locator('.streak').textContent(),'3 streak ×2');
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

test('Whiteout shows the bet, pays it once and resets it on replay and return',async t=>{
  const profile=Array(280).fill(0);
  profile.splice(0,7,2,170,4095,10,0,1,0);
  profile.fill(3,172,182);
  const {page,act,live}=await open(t,{profile,width:1100,height:650});
  await act('play','.hero');
  await live();
  assert.equal(await page.locator('.dare').textContent(),'Win without Focus');
  await page.keyboard.press('Escape');
  assert.match(await page.locator('.pause-card .wager').textContent(),/Win without using Focus/);
  for (const [width,height] of [[568,320],[320,568],[1100,650]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.locator('#overlay').evaluate(el=>
      el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight
    ),'the dare and resume button fit at '+width+' × '+height);
  }
  await act('resume');
  for (;;) {
    const frame=await page.waitForFunction(()=>hunt.phase===4 ? 'done' : target(),null,{timeout:10000});
    const xy=await frame.jsonValue();
    await frame.dispose();
    if (xy==='done') break;
    await page.mouse.click(...xy);
    await page.waitForTimeout(300);
  }
  assert.equal(await page.locator('.dare-won .coins').textContent(),'25');
  const total=Number(await page.locator('.tally .coins').textContent());
  assert.equal(await page.evaluate(()=>hunt.save[1]),profile[1]+total);
  const saved=await page.evaluate(()=>[...hunt.save]);
  await act('retry','#overlay');
  await live();
  assert.equal(await page.locator('.dare').textContent(),'Win without Focus');
  await page.keyboard.down('Shift');
  await page.waitForSelector('.dare.lost');
  await page.keyboard.up('Shift');
  assert.equal(await page.locator('.dare').textContent(),'Dare missed');
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('blood-hunt/v2'))),saved);
  assert.equal(await page.locator('#balance').textContent(),String(saved[1]));
  assert.equal(await page.locator('.level:enabled').last().getAttribute('data-n'),'11');
  assert.equal(await page.evaluate(async ()=>(await import('./js/main.js')).hunt.extra[20]),1);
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
  await page.click('#equipment [data-action="weapon"][data-n="11"]');
  await page.selectOption('#equipment select','4');
  await act('practice','#equipment');
  await page.waitForSelector('.brief');
  assert.match(await page.innerText('.brief'),/Blood Moon/i);
  await page.keyboard.press('Space');
  await live();
  assert.equal(await page.evaluate(()=>hunt.hud[2]),4);
  assert.equal(await page.evaluate(()=>hunt.hud[28]),11);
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

test('campaign tabs, practice visits and scenery replacement work on a narrow phone', async t => {
  const {page,act}=await open(t,{width:320,height:568,phone:true,watchGrounds:true});
  assert.equal(await page.locator('#acts button').count(),3);
  assert.equal(await page.locator('#equipment .rack button').count(),12);
  assert.equal(await page.locator('#equipment select option').count(),18);
  await page.tap('#acts [data-n="2"]');
  await page.tap('#regions [data-n="17"]');
  assert.equal(await page.locator('[data-action="next-zone"]').isDisabled(),true);
  assert.match(await page.innerText('#region-title'),/Blood Moon Lake/i);
  assert.equal(await page.locator('.level:disabled').count(),6);
  assert.equal(await page.locator('.level').last().getAttribute('data-n'),'107');
  await act('visit');
  await page.waitForSelector('.brief');
  assert.equal(await page.evaluate(()=>hunt.hud[2]),17);
  await act('pause','#theater');
  await act('range-exit');
  await page.selectOption('#equipment select','7');
  await act('practice','#equipment');
  await page.waitForFunction(()=>hunt.hud[2]===7);
  assert.deepEqual(await page.evaluate(()=>lakes.map(bitmap=>bitmap.width>0)),[false,true]);
  await act('pause','#theater');
  await act('range-exit');
  assert.equal(await page.evaluate(()=>hunt.next),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
});

test('a v1 player continues at the start of Act II and keeps the old save', async t => {
  const {page,act}=await open(t);
  const save=Array(120).fill(0);
  save.splice(0,13,1,850,255,7,0,1,0,1,1,0,5100,297,11);
  save.fill(2,16,48);
  save.fill(3,84);
  save[83]=3500;
  await page.evaluate(data=>localStorage.setItem('blood-hunt/v1',JSON.stringify(data)),save);
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  assert.equal(await page.getAttribute('#acts [aria-pressed=true]','data-n'),'1');
  assert.equal(await page.getAttribute('.level:enabled','data-n'),'36');
  assert.equal(await page.getAttribute('#equipment .rack [aria-pressed=true]','data-n'),'7');
  assert.match(await page.innerText('#balance'),/850/);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('blood-hunt/v1'))),save);
  const newer=await page.evaluate(()=>JSON.parse(localStorage.getItem('blood-hunt/v2')));
  assert.equal(newer.length,280);
  assert.equal(newer[64+35],3500);
  await act('prev-zone');
  assert.equal(await page.locator('.level .lit').count(),18);
  await act('next-zone');
  await act('play','.hero');
  await page.waitForSelector('.brief');
  assert.match(await page.innerText('.brief'),/Harvest Run/i);
});

for (const phone of [false,true]) test('First steps on '+(phone?'touch':'desktop')+' recovers from two misses and keeps upgrades',async t=>{
  const profile=Array(280).fill(0);
  profile.splice(0,9,2,120,3,1,0,1,0,0,Number(phone));
  profile[16]=3;
  const {page,act,live,shot}=await open(t,{phone,width:phone?390:1280,height:phone?844:760,profile});
  await act('lesson','.hero');
  await live();
  assert.deepEqual(await page.evaluate(()=>[hunt.hud[13],hunt.hud[28],hunt.save[16]]),[2,0,3]);
  const wait=step=>page.waitForFunction(step=>hunt.extra[11]===step,step);
  for(let i=0;i<2;i++) {
    if (phone) await page.touchscreen.tap(190,240);
    else await page.mouse.click(620,280);
    await page.waitForFunction(i=>hunt.hud[26]===i+1 && !hunt.hud[15],i);
    if(!i) await page.waitForFunction(()=>hunt.hud[45]>.55);
  }
  await wait(6);
  await wait(0);
  assert.match(await page.innerText('.callout'),/wooden duck/i);
  await shot();
  await wait(1);
  await shot();
  await wait(7);
  assert.equal(await page.locator('.streak').isVisible(),false);
  assert.match(await page.innerText('.callout'),phone?/tap focus/i:/hold shift/i);
  if(phone) await act('focus','#hud');
  else await page.keyboard.down('Shift');
  await wait(8);
  await shot();
  if(!phone) await page.keyboard.up('Shift');
  await page.waitForSelector('[aria-label="Lesson complete"]');
  assert.deepEqual(await page.evaluate(()=>[hunt.save[1],hunt.save[3],hunt.save[16],hunt.save[172]]),[145,1,3,0]);
  await act('play','#overlay');
  await live();
  assert.equal(await page.evaluate(()=>hunt.hud[28]),1);
});
