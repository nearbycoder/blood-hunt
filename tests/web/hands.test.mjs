import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';

test('Quest hand tracking selects, shoots and pauses with pinches and no controllers',async t=>{
  const {page,act,live}=await open(t,{width:1120,height:560,headset:true});
  await page.evaluate(()=>{
    headset.primaryInputMode='hand';
    headset.hands.right.position.set(.22,.98,-.36);
    headset.hands.right.quaternion.set(0,0,0,1);
  });
  await act('vr','.hero');
  await act('launch-vr','dialog');
  await page.waitForFunction(()=>hunt.x.input[312]===2 && !!(hunt.x.input[313]&4));
  const frames=async duration=>{
    const time=await page.evaluate(()=>hunt.x.input[0]);
    await page.waitForFunction(until=>hunt.x.input[0]>=until,time+duration);
  };
  const aim=async(x,y,z=-2.179)=>{
    await page.evaluate(([x,y,z])=>{
      const dx=x-.22,dy=y-1.36,dz=z+.36;
      const w=Math.hypot(dx,dy,dz)-dz, k=1/Math.hypot(dy,dx,w);
      headset.hands.right.quaternion.set(dy*k,-dx*k,0,w*k);
    },[x,y,z]);
    await frames(.24);
  };
  const pinch=async()=>{
    await page.evaluate(()=>headset.hands.right.updatePinchValue(1));
    await frames(.16);
    await page.evaluate(()=>headset.hands.right.updatePinchValue(0));
    await frames(.20);
  };
  assert.equal(await page.evaluate(()=>hunt.phase),3);
  await aim(-.492,1.65);
  await pinch();
  await live();
  await page.waitForFunction(()=>hunt.hud[45]>.8);
  await aim(...await page.evaluate(()=>[...hunt.hud.slice(42,45)]));
  await pinch();
  assert.deepEqual(await page.evaluate(()=>[hunt.hud[8],hunt.hud[26]]),[1,1]);
  await aim(-.803,.788);
  await pinch();
  assert.ok(await page.evaluate(()=>hunt.hud[14]>0 || hunt.hud[12]===hunt.hud[13]));
  await aim(-.803,.652);
  await pinch();
  assert.equal(await page.evaluate(()=>hunt.hud[20]),1);
  await pinch();
  assert.equal(await page.evaluate(()=>hunt.hud[20]),0);
  await aim(.879,.72);
  await pinch();
  assert.deepEqual(await page.evaluate(()=>[hunt.phase,hunt.hud[26]]),[3,1]);
});
