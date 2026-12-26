import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';
import {pack} from '../../docs/js/progress.js';

function campaign(clears) {
  const save=Array(280).fill(0);
  save.splice(0,13,2,clears*125,4095,9,1,0,1,1,1,0,20900,clears*20,21);
  save.fill(2,16,64);
  save.fill(2910,64,64+clears);
  save.fill(3,172,172+clears);
  return save;
}

test('a save link transfers progress with confirmation, preserves local preferences and can be undone',async t=>{
  const source=campaign(72);
  const {page,act}=await open(t,{profile:source,phone:true,width:320,height:568});
  // Do not overwrite the machine clipboard during automated tests.
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:text=>{window.copied=text;}}}));
  await act('vr','.hero');
  await act('log','dialog');
  await act('copy-save','dialog');
  const exported=await page.evaluate(()=>window.copied);
  assert.equal(new URL(exported).hash,pack(source));
  const local=campaign(4);
  local.splice(4,6,0,1,0,0,0,1);
  local[3]=1;
  await page.evaluate(words=>localStorage.setItem('blood-hunt/v2',JSON.stringify(words)),local);
  const check=async expected=>assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('blood-hunt/v2'))),expected);
  await page.goto('about:blank');
  await page.goto(exported);
  await page.waitForSelector('dialog .snapshot');
  assert.ok(!new URL(page.url()).hash);
  assert.match(await page.locator('.snapshot').first().textContent(),/72 \/ 108 cleared/);
  assert.match(await page.locator('.snapshot').last().textContent(),/4 \/ 108 cleared/);
  assert.ok(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth));
  await check(local);
  await act('close','dialog');
  await check(local);
  await page.goto(exported);
  await page.waitForSelector('dialog .snapshot');
  await act('accept-save','dialog');
  const expected=source.slice();
  expected.splice(4,6,...local.slice(4,10));
  await check(expected);
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  assert.equal(await page.locator('#star-total').innerText(),'216 / 324');
  assert.equal(await page.getAttribute('#acts [aria-pressed=true]','data-n'),'2');
  assert.match(await page.locator('.hero [data-action="play"]').innerText(),/continue/i);
  await act('log','.campaign-heading');
  await act('backup','dialog');
  await act('accept-save','dialog');
  await check(local);
  assert.equal(await page.locator('#star-total').innerText(),'12 / 324');
  await page.goto(exported.slice(0,-3));
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Incomplete'));
  await check(local);
  assert.equal(await page.isVisible('dialog'),false);
});

test('a denied clipboard leaves a selectable link in the hunt log',async t=>{
  const {page,act}=await open(t);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
  await act('log','.campaign-heading');
  await act('copy-save','dialog');
  const input=page.locator('.save-url');
  assert.ok(await input.isVisible());
  assert.match(await input.inputValue(),/#save=/);
  assert.ok(await input.evaluate(n=>n.selectionStart===0 && n.selectionEnd===n.value.length));
});
test('a returning player can preview all looks, pin a favourite and restore automatic gear',async t=>{
  const {page,act}=await open(t,{profile:campaign(36),width:320,height:568,phone:true});
  await act('log','.campaign-heading');
  await act('fox','dialog');
  assert.match(await page.innerText('.portrait'),/pilot goggles/i);
  assert.equal(await page.locator('.looks button').count(),6);
  for (let id=5;id>=1;id--) {
    await page.tap('.looks [data-n="'+id+'"]');
    await page.waitForFunction(()=>document.querySelector('.portrait img').naturalWidth===768);
    assert.equal(await page.locator('.dress .primary').isDisabled(),id>2);
    assert.ok(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth));
  }
  await act('style','dialog');
  assert.equal(await page.evaluate(()=>hunt.save[13]),2);
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  await act('log','.campaign-heading');
  assert.match(await page.innerText('dialog [data-action="fox"]'),/ranger cap/i);
  await act('fox','dialog');
  await page.tap('.dress [data-n="0"]');
  assert.match(await page.innerText('.portrait'),/pilot goggles/i);
});
test('on a small phone the legend gallery opens a free encounter above dock controls',async t=>{
  const profile=campaign(1);
  const {page,act,live,shot}=await open(t,{width:320,height:568,phone:true,profile});
  await act('log','.campaign-heading');
  await act('legends','dialog');
  assert.equal(await page.locator('dialog .trophies button').count(),3);
  assert.ok(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth));
  await page.tap('dialog [data-action="legend"][data-n="2"]');
  await live();
  await page.waitForSelector('.legend-boss');
  assert.equal(await page.locator('.legend-boss .lit').count(),7);
  const armor=await page.locator('.legend-boss').boundingBox();
  const dock=await page.locator('.move-controls').boundingBox();
  assert.ok(armor.y+armor.height<dock.y && armor.x>=0 && armor.x+armor.width<=320);
  await shot();
  await page.waitForFunction(()=>hunt.hud[39]<7 && hunt.hud[39]>0);
  assert.equal(await page.locator('.legend-card').isVisible(),false);
  assert.equal(await page.locator('.legend-name').textContent(),'Armor hit!');
  assert.equal(await page.locator('.legend-boss .lit').count(),6);
  assert.deepEqual(await page.evaluate(()=>[...hunt.save]),profile);
});
test('the published field guide offers a one-click Cinderwing flight to a new player',async t=>{
  const {page,live}=await open(t);
  await page.goto(new URL('#legends',page.url()).href);
  const button=page.locator('#legends [data-action="legend"]').first();
  await page.waitForFunction(()=>document.querySelector('#legends img').naturalWidth===768);
  assert.match(await button.innerText(),/cinderwing/i);
  await button.click();
  await live();
  assert.deepEqual(await page.evaluate(()=>[hunt.hud[2],hunt.hud[39],hunt.save[14]]),[5,3,0]);
});
