import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';

test('holding right-click for Focus still lets the player shoot with the left button', async t => {
  const {page,act,live,shot}=await open(t);
  await act('play','.hero');
  await page.waitForSelector('.brief');
  await page.keyboard.press('Space');
  await live();
  await page.mouse.move(500,300);
  await page.mouse.down({button:'right'});
  await page.waitForFunction(()=>hunt.hud[20]===1);
  await shot();
  await page.waitForFunction(()=>hunt.hud[26]>0,null,{timeout:1500});
  assert.equal(await page.evaluate(()=>hunt.hud[8]),1);
  assert.equal(await page.evaluate(()=>hunt.hud[20]),1);
  await page.mouse.up({button:'right'});
  await page.waitForFunction(()=>!hunt.hud[20]);
});

test('one finger can move on the dock while a second finger shoots', async t => {
  const {page,act,live}=await open(t,{width:844,height:390,phone:true});
  await act('settings');
  await page.tap('dialog [data-pref="moving"]');
  await act('close','dialog');
  await act('play','.hero');
  await live();
  const touch=await page.context().newCDPSession(page);
  const button=await page.locator('#hud [data-action="right"]').boundingBox();
  const move={id:1,x:button.x+button.width/2,y:button.y+button.height/2};
  const press=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
  await press('touchStart',[move]);
  await page.waitForFunction(()=>hunt.x.input[8]>.12);
  const pt=await page.waitForFunction(()=>target());
  const [x,y]=await pt.jsonValue();
  await press('touchStart',[move,{x,y,id:2}]);
  await press('touchEnd',[move]);
  await page.waitForFunction(()=>hunt.hud[26]>0,null,{timeout:1500});
  await press('touchEnd',[]);
  assert.equal(await page.evaluate(()=>hunt.hud[8]),1);
});
