import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';

// Learn the whole game with two emulated hands: fetch shells from the table,
// drop them in the breech, flick it shut and steady the barrels.
async function twoHands(t) {
  const {page,act}=await open(t,{width:1120,height:560,headset:true});
  await page.evaluate(()=>{
    window.gun=headset.controllers.right; window.free=headset.controllers.left;
    gun.position.set(.22,.98,-.36); gun.quaternion.set(0,0,0,1);
    free.position.set(-.2,.93,-.28); free.quaternion.set(0,0,0,1);
    const up=1.6-headset.position.y;
    window.aim=(x,y,z)=>{
      const dx=x-gun.position.x,dy=y-gun.position.y-up,dz=z-gun.position.z;
      const w=Math.hypot(dx,dy,dz)-dz,k=1/Math.hypot(dy,dx,w);
      gun.quaternion.set(dy*k,-dx*k,0,w*k);
    };
    window.reach=(x,y,z)=>{
      free.position.set(x,y-up,z);
    };
    window.squeeze=(who,key,down)=>who.updateButtonValue(key,down?1:0);
  });
  await act('vr','.hero');
  await act('launch-vr','dialog');
  await page.waitForFunction(()=>hunt.x.input[3]===1);
  const rest=async(s=.2)=>{
    const now=await page.evaluate(()=>hunt.x.input[0]);
    await page.waitForFunction(until=>hunt.x.input[0]>=until,now+s);
  };
  const step=n=>page.waitForFunction(n=>hunt.extra[11]===n,n);
  const pull=async()=>{
    await page.evaluate(()=>squeeze(gun,'trigger',true)); await rest(.12);
    await page.evaluate(()=>squeeze(gun,'trigger',false)); await rest(.12);
  };
  return {page,rest,step,pull};
}

test('First steps teaches loading by hand and waits for every step',async t=>{
  const {page,rest,step,pull}=await twoHands(t);
  await page.evaluate(()=>aim(.492,1.23,-2.179));
  await rest();
  await pull();
  await page.waitForFunction(()=>hunt.hud[1]===110 && hunt.phase===1);
  await page.waitForFunction(()=>hunt.phase===2);
  const shoot=async()=>{
    await page.waitForFunction(()=>hunt.hud[40]===1 && hunt.hud[45]>.3);
    await page.evaluate(()=>aim(...hunt.hud.slice(42,45)));
    await rest(.22);
    await pull();
  };
  // Doing nothing never fails or skips a step.
  await rest(1.5);
  assert.equal(await page.evaluate(()=>hunt.extra[11]),0);
  await shoot();
  await step(1);
  await shoot();
  await step(2);
  assert.deepEqual(await page.evaluate(()=>[hunt.extra[0],hunt.extra[1],hunt.hud[12]]),[1,1,0]);
  await page.evaluate(()=>reach(hunt.extra[26],hunt.extra[27]+.05,hunt.extra[28]));
  await rest();
  await page.evaluate(()=>squeeze(free,'squeeze',true));
  await step(3);
  await page.evaluate(()=>reach(...hunt.extra.slice(29,32)));
  await page.waitForFunction(()=>hunt.hud[12]===2);
  await page.evaluate(()=>squeeze(free,'squeeze',false));
  // A flick of the wrist closes it.
  await page.evaluate(async()=>{
    for(let i=0;i<7;i++) {
      const a=i*.1;
      gun.quaternion.set(Math.sin(a/2),0,0,Math.cos(a/2));
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    }
  });
  await step(5);
  await page.evaluate(()=>{ gun.quaternion.set(0,0,0,1); reach(gun.position.x-.02,gun.position.y+.33,gun.position.z-.33); });
  await rest();
  await page.evaluate(()=>squeeze(free,'squeeze',true));
  await step(7);
  assert.equal(await page.evaluate(()=>hunt.hud[20]),0,'steadying the gun never spends Focus');
  await page.evaluate(()=>squeeze(free,'squeeze',false));
  await page.evaluate(()=>{ reach(-.3,1.2,-.1); squeeze(gun,'squeeze',true); });
  await step(8);
  await page.evaluate(()=>squeeze(gun,'squeeze',false));
  for (let i=0;i<8 && await page.evaluate(()=>hunt.extra[11])===8;i++) { await shoot(); await rest(.3); }
  await page.waitForFunction(()=>hunt.phase===4);
  assert.deepEqual(await page.evaluate(()=>[hunt.save[1],hunt.save[15]&1,hunt.save[172]]),[25,1,0]);
});

test('loading by hand can be turned off, and the shell table moves and is remembered',async t=>{
  const {page,rest,pull}=await twoHands(t);
  const point=async(x,y)=>{ await page.evaluate(([x,y])=>aim(x,y,-2.179),[x,y]); await rest(); await pull(); };
  await point(-.492,1.65);
  await page.waitForFunction(()=>hunt.phase===2);
  const before=await page.evaluate(()=>[...hunt.extra.slice(26,29)]);
  await page.evaluate(()=>reach(hunt.extra[26],hunt.extra[27]-.012,hunt.extra[28]+.152));
  await rest();
  await page.evaluate(()=>squeeze(free,'squeeze',true));
  await rest(.15);
  await page.evaluate(()=>reach(hunt.extra[26],hunt.extra[27]+.108,hunt.extra[28]+.152));
  await rest(.3);
  await page.evaluate(()=>squeeze(free,'squeeze',false));
  await rest();
  const after=await page.evaluate(()=>[...hunt.extra.slice(26,29)]);
  assert.ok(after[1]-before[1]>.08 && after[1]-before[1]<.16, 'the table follows the hand up');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('blood-hunt/v2'))[15]>>>3 !== 0),true);
  assert.equal(await page.evaluate(()=>hunt.action('handload')),true);
  await rest();
  assert.equal(await page.evaluate(()=>hunt.extra[0]),0);
});
