import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as abi from '../../docs/host/abi.js';
import {open,observeSound} from './browser.mjs';

// Learn the whole game with two emulated hands: fetch shells from the table,
// drop them in the breech, flick it shut and steady the barrels.
async function twoHands(t,profile=null) {
  const {page,act}=await open(t,{width:1120,height:560,headset:true,profile});
  await observeSound(page);
  await page.evaluate(()=>{
    const left=hunt.save[8],side=left?-1:1;
    window.gun=headset.controllers[left?'left':'right'];
    window.free=headset.controllers[left?'right':'left'];
    gun.position.set(.22*side,.98,-.36); gun.quaternion.set(0,0,0,1);
    free.position.set(-.2*side,.93,-.28); free.quaternion.set(0,0,0,1);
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
  assert.ok(await page.evaluate(()=>clips.includes('guide-aim') && mix.context.state==='running'));
  await shoot();
  await step(1);
  await shoot();
  await step(2);
  assert.deepEqual(await page.evaluate(()=>[hunt.extra[0],hunt.extra[1],hunt.hud[12]]),[1,1,0]);
  await page.evaluate(()=>reach(hunt.extra[26],hunt.extra[27]+.05,hunt.extra[28]));
  await rest();
  await page.evaluate(()=>squeeze(free,'squeeze',true));
  await step(3);
  await page.evaluate(()=>squeeze(free,'squeeze',false));
  await step(2);
  assert.equal(await page.evaluate(()=>hunt.extra[14]),0,'dropped shells return the lesson to the table');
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
  assert.deepEqual(await page.evaluate(()=>clips.filter(c=>['guide-ring','shell-lift','shell-seat','break-click'].includes(c))),
    ['guide-ring','shell-lift','shell-lift','shell-seat','break-click']);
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
  assert.deepEqual(await page.evaluate(()=>clips.filter(c=>c.startsWith('guide-')||c==='victory')),
    ['guide-aim','guide-ring','victory']);
  assert.deepEqual(await page.evaluate(()=>[hunt.save[1],hunt.save[15]&1,hunt.save[172]]),[25,1,0]);
});

test('loading by hand can be turned off, and the shell table moves and is remembered',async t=>{
  const {page,rest,pull}=await twoHands(t);
  const point=async(x,y)=>{ await page.evaluate(([x,y])=>aim(x,y,-2.179),[x,y]); await rest(); await pull(); };
  await point(-.492,1.65);
  await page.waitForFunction(()=>hunt.phase===2);
  const before=await page.evaluate(()=>[...hunt.extra.slice(26,29)]);
  await page.evaluate(()=>aim(0,3,-8));
  await rest();
  await pull();
  await pull();
  await page.waitForFunction(()=>hunt.extra[1]===1);
  await page.evaluate(()=>reach(hunt.extra[26],hunt.extra[27]-.012,hunt.extra[28]+.152));
  await rest();
  await page.evaluate(()=>squeeze(free,'squeeze',true));
  await rest(.15);
  assert.equal(await page.evaluate(()=>hunt.extra[14]),0,'the handle stays reachable during a reload');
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
  await page.waitForFunction(()=>!hunt.hud[14]);
  await page.evaluate(()=>{gun.quaternion.set(0,0,0,1);reach(.22,1.30,-.68);});
  await rest();
  await page.evaluate(()=>squeeze(free,'squeeze',true));
  await rest();
  assert.deepEqual(await page.evaluate(()=>[hunt.extra[13],hunt.hud[20]]),[1,0],'steadying still works with automatic loading');
});

test('a left-handed hunt survives a pause with a magazine, a solar load and leaving XR',async t=>{
  const profile=Array(280).fill(0);
  profile.splice(0,9,2,0,4095,4,0,1,0,0,1);
  const {page,rest,pull}=await twoHands(t,profile);
  const button=async key=>{
    await page.evaluate(key=>squeeze(gun,key,true),key); await rest(.1);
    await page.evaluate(key=>squeeze(gun,key,false),key); await rest(.1);
  };
  await button('y-button');
  await page.waitForFunction(()=>hunt.phase===2 && hunt.hud[45]>.6);
  await page.evaluate(()=>aim(...hunt.hud.slice(42,45)));
  await rest(.1);
  await pull();
  assert.equal(await page.evaluate(()=>hunt.hud[8]),1);
  await button('x-button');
  await page.waitForFunction(()=>hunt.extra[1]===1);
  assert.ok(await page.evaluate(()=>hunt.extra[26]>0),'table on the right for the left-handed player');
  await page.evaluate(()=>{reach(hunt.extra[26],hunt.extra[27]+.05,hunt.extra[28]);squeeze(free,'squeeze',true);});
  await page.waitForFunction(()=>hunt.extra[14]===1);
  await button('y-button');
  await page.evaluate(()=>squeeze(free,'squeeze',false));
  assert.deepEqual(await page.evaluate(()=>[hunt.phase,hunt.extra[14]]),[3,0]);
  await page.evaluate(()=>hunt.action('equip',9));
  await button('y-button');
  await page.evaluate(()=>aim(-.22,7,-1.8));
  await page.waitForFunction(()=>hunt.extra[3]>.25);
  await page.waitForFunction(()=>hunt.extra[1]===0 && hunt.hud[12]===9);
  await page.evaluate(()=>aim(0,3,-9)); await rest();
  await pull();
  await button('x-button');
  await page.waitForFunction(()=>hunt.extra[1]===1);
  await page.evaluate(()=>document.querySelector('[data-action="exit-vr"]').click());
  await page.waitForSelector('.pause-card');
  await page.click('[data-action="resume"]');
  await page.waitForFunction(()=>hunt.phase===2 && !hunt.hud[14] && hunt.hud[12]===9);
  assert.deepEqual(await page.evaluate(()=>[hunt.extra[0],hunt.extra[1],hunt.extra[13],hunt.extra[14]]),[0,0,0,0]);
});

async function maskPoses(page,hand) {
  await page.evaluate(hand=>{
    const source=[...headset.activeSession.inputSources].find(s=>s.handedness===hand);
    const getPose=XRFrame.prototype.getPose;
    window.showGrip=window.showAim=true;
    XRFrame.prototype.getPose=function(space,...args){
      if ((!showGrip && space===source.gripSpace) || (!showAim && space===source.targetRaySpace)) return null;
      return getPose.call(this,space,...args);
    };
  },hand);
}

test('the sight follows the controller when only its grip or only its ray is visible',async t=>{
  const {page,rest,pull}=await twoHands(t);
  await page.evaluate(()=>aim(.492,1.23,-2.179));
  await rest();
  await pull();
  await page.waitForFunction(()=>hunt.hud[1]===110 && hunt.phase===2);
  await maskPoses(page,'right');
  for(const pose of [abi.TRACKED_GRIP,abi.TRACKED_AIM]) {
    await page.waitForFunction(()=>hunt.hud[40]===1 && hunt.hud[45]>.3);
    await page.evaluate(grip=>{
      showGrip=grip;
      showAim=!grip;
      aim(...hunt.hud.slice(42,45));
    },pose===abi.TRACKED_GRIP);
    await rest(.22);
    assert.equal(await page.evaluate(i=>hunt.x.input[i],abi.IN_HANDS+abi.HAND_STRIDE+abi.HAND_TRACKED),pose);
    await pull();
    assert.equal(await page.evaluate(()=>hunt.hud[8]),pose===abi.TRACKED_GRIP?1:2);
  }
});

test('a connected controller without either pose stops moving and needs fresh presses on return',async t=>{
  const profile=Array(280).fill(0);
  profile.splice(0,9,2,0,4095,4,1,1,0,0,1);
  const {page,rest}=await twoHands(t,profile);
  await page.evaluate(()=>squeeze(gun,'y-button',true));
  await rest(.12);
  await page.evaluate(()=>squeeze(gun,'y-button',false));
  await page.waitForFunction(()=>hunt.phase===2);
  await maskPoses(page,'left');
  await page.evaluate(()=>{
    showAim=showGrip=false;
    gun.updateAxes('thumbstick',1,-1);
    squeeze(gun,'trigger',true);
  });
  const state=()=>page.evaluate(()=>[hunt.hud[26],hunt.hud[12],hunt.hud[14],hunt.extra[1]]);
  await rest(.55);
  const input=await page.evaluate(n=>[...hunt.x.input.slice(0,n)],abi.IN_HANDS+abi.HAND_STRIDE);
  const left=i=>input[abi.IN_HANDS+i];
  assert.deepEqual([left(abi.HAND_KIND),left(abi.HAND_TRACKED),left(abi.HAND_TRIGGER),
    left(abi.HAND_STICK_X),left(abi.HAND_STICK_Y)],[abi.HAND_CONTROLLER,0,1,1,-1]);
  assert.equal(input[abi.IN_HEAD],0);
  assert.deepEqual(await state(),[0,9,0,0]);
  await page.evaluate(()=>{showAim=showGrip=true;});
  await rest(.30);
  assert.ok(await page.evaluate(i=>hunt.x.input[i]>.1,abi.IN_HEAD),'a tracked stick moves again');
  assert.deepEqual(await state(),[0,9,0,0],'the held trigger must first be released');
  await page.evaluate(()=>{gun.updateAxes('thumbstick',0,0);squeeze(gun,'trigger',false);});
  await rest(.12);
  await page.evaluate(()=>squeeze(gun,'trigger',true));
  await page.waitForFunction(()=>hunt.hud[26]>0);
  await page.evaluate(()=>{squeeze(gun,'trigger',false);showAim=showGrip=false;squeeze(gun,'x-button',true);});
  await rest(.25);
  const before=await state();
  assert.ok(before[0]>0 && before[1]>0 && before[2]===0 && before[3]===0);
  await page.evaluate(()=>{showAim=showGrip=true;});
  await rest(.25);
  assert.deepEqual(await state(),before,'a hidden reload button cannot replay');
  await page.evaluate(()=>squeeze(gun,'x-button',false));
  await rest(.12);
  await page.evaluate(()=>squeeze(gun,'x-button',true));
  await page.waitForFunction(()=>hunt.extra[1]===1);
});
