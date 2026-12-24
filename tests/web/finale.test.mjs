import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';

test('play the three waves of Blood Moon, save the last stars and continue to Endless', async t=>{
  const profile=Array(280).fill(0);
  profile.splice(0,13,2,865,4095,11,0,1,0,1,0,0,2590,2750,23);
  profile.fill(3,16,64);
  profile.fill(3,172,279);
  const {page,act,live}=await open(t,{profile});
  assert.equal(await page.locator('#acts [aria-pressed=true]').getAttribute('data-n'),'2');
  assert.equal(await page.locator('.level:enabled').last().getAttribute('data-n'),'107');
  await act('play','.hero');
  await page.waitForSelector('.brief');
  assert.match(await page.innerText('.brief'),/52 marks/i);
  await live();
  assert.equal(await page.evaluate(()=>hunt.hud[1]),107);
  const waves=new Set();
  // Shoot only via the mouse. Wait for each bird to enter the forward field.
  for (;;) {
    const frame=await page.waitForFunction(()=>{
      if (hunt.phase===4) return {done:true};
      const xy=target(), event=hunt.hud[32];
      if (xy || (event>=13 && event<=15)) return {xy,event};
    },null,{timeout:10000});
    const {done,xy,event}=await frame.jsonValue();
    await frame.dispose();
    if (done) break;
    if (event>=13 && event<=15) waves.add(event);
    if (xy) await page.mouse.click(...xy);
    await page.waitForTimeout(xy ? 145 : 60);
  }
  assert.deepEqual([...waves],[13,14,15]);
  assert.match(await page.innerText('.result-card h2'),/campaign complete/i);
  assert.equal(await page.locator('.result-card .lit').count(),3);
  assert.match(await page.innerText('.result-card .bounty'),/moon reaver caught.*300/is);
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('blood-hunt/v2')));
  assert.ok(save[171]>0 && save[1]>profile[1] && save[11]>profile[11]);
  assert.equal(save.slice(172).reduce((a,b)=>a+b),324);
  assert.equal(save[14],4,'Moon Reaver is recorded');
  for (const [width,height] of [[320,568],[568,320],[812,375],[1280,760]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.locator('#overlay').evaluate(el=>
      el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight
    ),'all finale actions fit at '+width+' × '+height);
  }
  await act('endless','#overlay');
  await live();
  assert.deepEqual(await page.evaluate(()=>[...hunt.hud.slice(1,3)]),[108,17]);
  await act('pause','#hud');
  await act('home','#overlay');
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  assert.equal(await page.locator('.level .lit').count(),18);
  assert.equal(await page.locator('#acts [aria-label^="36 of 36"]').count(),3);
});
