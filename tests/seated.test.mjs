import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Experience} from '../docs/host/core.js';
import {Hunt, ENDLESS, PHASE} from '../docs/js/game.js';
import * as abi from '../docs/host/abi.js';

const module = new WebAssembly.Module(readFileSync(new URL('../docs/hunt.wasm',import.meta.url)));

// A seated 1.22 m eye pose is centered on the dock by the Blood rig.
// Use the public WebXR frame format, including both eye transforms, and
// unprojected world positions for the controller's target ray.
function inputFrame(input, time, hand, aim, press) {
  input.fill(0);
  input.set([time,1/90,2,abi.MODE_VR,abi.DEVICE_QUEST,90]);
  input.set([0,1.22,0,0,0,0,1],abi.IN_HEAD);
  for(let eye=0;eye<2;eye++) {
    input.set([
      1,0,0,0, 0,1,0,0, 0,0,1,0, eye === 0 ? .032 : -.032,-1.22,0,1,
      1,0,0,0, 0,1,0,0, 0,0,-1.0006,-1, 0,0,-.060018,0,
    ],abi.IN_VIEWS+eye*abi.VIEW_STRIDE);
  }
  const origin=hand===1?.22:-.22;
  const delta=[aim[0]-origin,aim[1]-1.36,aim[2]+.36];
  const [x,y,z]=delta;
  const w=Math.hypot(x,y,z)-z;
  const k=1/Math.hypot(y,x,w);
  const pose=[origin,.98,-.36, y*k,-x*k,0,w*k];
  const at=abi.IN_HANDS+hand*abi.HAND_STRIDE;
  input[at+abi.HAND_KIND]=abi.HAND_CONTROLLER;
  input[at+abi.HAND_TRACKED]=abi.TRACKED_GRIP|abi.TRACKED_AIM;
  input[at+abi.HAND_BUTTONS]=press ? abi.BTN_TRIGGER : 0;
  input[at+abi.HAND_TRIGGER]=Number(press);
  input.set(pose,at+abi.HAND_AIM);
  input.set(pose,at+abi.HAND_GRIP);
}

function oldest(d) {
  let best=-1;
  for(let j=40;j<160;j+=10) {
    if(d[j]!==1 || d[j+5]<.34) continue;
    if(best<0 || d[j+5]>d[best+5]) best=j;
    if(d[j+1]===4) return j;
  }
  return best;
}

test('all 108 levels are winnable seated with either controller, within the forward field', t=>{
  const h=new Hunt(Experience.of(module));
  const {x,hud}=h;
  let frames=0, maxYaw=0, maxPitch=0, maxInstances=0, maxDraws=0;
  const memory=[];
  for(let id=0;id<ENDLESS;id++) {
    const hand=id%2;
    let aim=[0,2,-8];
    assert.ok(h.action('start',id));
    h.action('skip');
    for(let frame=0;frame<7200 && h.phase!==PHASE.results;frame++) {
      // Track a flying duck before squeezing. Blood XR smooths controller
      // poses, so snapping to the bird only on the trigger frame is too late.
      const j=oldest(hud);
      const fire=j>=0 && hud[j+5]>.58 && frame%27===0 && hud[12] && !hud[14];
      if(j>=0) {
        aim=hud.slice(j+2,j+5);
        maxYaw=Math.max(maxYaw,Math.abs(Math.atan2(aim[0],-aim[2])*180/Math.PI));
        maxPitch=Math.max(maxPitch,Math.abs(Math.atan2(aim[1]-1.6,-aim[2])*180/Math.PI));
      }
      inputFrame(x.input,frames++/90,hand,aim,fire);
      x.frame();
      h.read();
      maxInstances=Math.max(maxInstances,x.out[abi.OUT_INSTANCES]);
      maxDraws=Math.max(maxDraws,x.out[abi.OUT_DRAWS]);
      assert.ok(Math.abs(x.input[abi.IN_HEAD+1]-1.6)<.0001);
      assert.equal(x.input[abi.IN_HEAD],0,'no dock movement needed');
    }
    assert.equal(h.phase,PHASE.results,h.current.name);
    assert.equal(hud[21],1,h.current.name+' '+hud[7]+'/'+h.current.goal);
    assert.equal(hud[22],3,h.current.name);
    if((id+1)%6===0) memory.push(x.e.memory.buffer.byteLength);
  }
  t.diagnostic(`${frames} simulated frames at 90 Hz. Aim to ${maxYaw.toFixed(1)}° sideways and ${maxPitch.toFixed(1)}° vertically.`);
  t.diagnostic(`Peak ${maxInstances} instances and ${maxDraws} draws. Wasm MiB per ground ${memory.map(n=>(n/1048576).toFixed(1)).join(', ')}`);
  assert.equal(hud[31],ENDLESS);
  assert.equal(h.save[14],7,'the seated route catches all three legends');
  assert.ok(maxYaw<42 && maxPitch<32,'a seated player can aim forward throughout');
  assert.ok(maxInstances<x.maxInstances);
  assert.ok(memory.at(-1)-memory[0]<4*1024*1024,'bounded memory after warming up the HUD');
});
test('the in-world Pause button and readout follow the active hand',()=>{
  for (const hand of [0,1]) {
    const h=new Hunt(Experience.of(module));
    h.action('start',0);
    h.action('skip');
    const aim=[hand ? .879 : -.879,.72,-2.179];
    for (let i=0;i<=24;i++) {
      inputFrame(h.x.input,i/90,hand,aim,i===24);
      h.x.frame();
      h.read();
    }
    assert.equal(h.phase,PHASE.pause);
    assert.equal(h.hud[26],0,'pausing cannot cost a shot');
  }
});
test('a held pinch on either dashboard control never fires an automatic weapon',()=>{
  const h=new Hunt(Experience.of(module));
  assert.ok(h.action('practice',11));
  h.action('skip');
  const frame=(i,aim,press)=>{
    inputFrame(h.x.input,i/90,1,aim,press);
    h.x.frame(); h.read();
  };
  for(let i=0;i<200;i++){
    const point=i<95 ? [-.803,.652,-2.179] : [-.803,.788,-2.179];
    frame(i,point,(i>=30 && i<95) || i>=140);
    if(i===75) assert.equal(h.hud[20],1);
  }
  assert.equal(h.hud[26],0);
  for(let i=200;i<255;i++) frame(i,[0,2,-8],i>=239);
  assert.ok(h.hud[26]>0);
});

test('losing both poses cancels a buffered shot until a fresh pull on either hand',()=>{
  for(const hand of [0,1]) for(const weapon of [0,4]) {
    const h=new Hunt(Experience.of(module)), {x,hud}=h;
    assert.ok(h.action('practice',weapon));
    h.action('skip');
    let frame=0;
    const at=abi.IN_HANDS+hand*abi.HAND_STRIDE;
    const step=(n,mask,trigger=false,button=0)=>{
      for(let i=0;i<n;i++) {
        inputFrame(x.input,frame++/90,hand,[0,2,-8],trigger);
        x.input[at+abi.HAND_TRACKED]=mask;
        x.input[at+abi.HAND_BUTTONS]|=button;
        x.frame(); h.read();
      }
    };
    const both=abi.TRACKED_GRIP|abi.TRACKED_AIM;
    step(24,both);
    step(1,both,true);
    step(weapon===0 ? 18 : 11,both);
    step(1,both,true); // Within the shot buffer, before the cycle ends.
    assert.equal(hud[26],1);
    step(28,0,true);
    assert.deepEqual([hud[26],hud[14]],[1,0],'no shot or empty reload at the last aim');
    step(24,abi.TRACKED_GRIP,true);
    assert.equal(hud[26],1,'a held trigger never resumes a burst');
    step(4,abi.TRACKED_GRIP);
    step(15,0,false,abi.BTN_PRIMARY);
    step(4,abi.TRACKED_AIM,false,abi.BTN_PRIMARY);
    assert.equal(hud[14],0,'no reload from the hidden primary button');
    step(3,abi.TRACKED_AIM);
    step(1,hand ? abi.TRACKED_GRIP : abi.TRACKED_AIM,true);
    assert.equal(hud[26],2,'either pose is enough for a new press');
  }
});

test('a transient pointer can still aim and fire without a controller pose',()=>{
  for (const source of [abi.POINTER_LEFT,abi.POINTER_RIGHT,abi.POINTER_ANY]) {
    const h=new Hunt(Experience.of(module)), {x}=h;
    assert.ok(h.action('start',0));
    h.action('skip');
    for (let frame=0;frame<36;frame++) {
      inputFrame(x.input,frame/90,1,[0,2,-8],false);
      x.input.fill(0,abi.IN_HANDS,abi.IN_POINTERS);
      if (frame===4 || frame===33) x.input.set([source,0,1.22,0,0,0,0,1],abi.IN_POINTERS);
      x.frame(); h.read();
    }
    assert.equal(h.hud[26],2,'one shot per pointer press');
  }
});

test('both hands keep their jobs through a fast grab, tracking gaps and a mid-load switch',()=>{
  for(const hand of [0,1]) {
    const h=new Hunt(Experience.of(module));
    const {x,extra:e,hud:d}=h;
    const profile=Array.from(h.save);
    profile[2]=4095;
    profile[3]=4;
    profile[8]=1-hand;
    h.restore(profile);
    h.action('start',0);
    h.action('skip');
    let frame=0;
    const side=hand ? 1 : -1;
    const rest=[-.22*side,1.33,-.2];
    const frames=(n,{point=rest,pinch=false,fire=false,gun=true,free=true,aim=[.22*side,1.36,-8]}={})=>{
      for(let i=0;i<n;i++) {
        inputFrame(x.input,frame++/90,hand,aim,fire);
        // WebXR can keep either controller connected without returning a pose.
        if(!gun) x.input[abi.IN_HANDS+hand*abi.HAND_STRIDE+abi.HAND_TRACKED]=0;
        const at=abi.IN_HANDS+(1-hand)*abi.HAND_STRIDE;
        x.input[at+abi.HAND_KIND]=abi.HAND_CONTROLLER;
        x.input[at+abi.HAND_TRACKED]=free ? abi.TRACKED_GRIP|abi.TRACKED_AIM : 0;
        x.input[at+abi.HAND_TRIGGER]=Number(pinch);
        const pose=[point[0],point[1]-.38,point[2],0,0,0,1];
        x.input.set(pose,at+abi.HAND_GRIP);
        x.input.set(pose,at+abi.HAND_AIM);
        x.frame();
        h.read();
      }
    };
    frames(45);
    frames(1,{fire:true});
    frames(30);
    const grab={point:[e[26],e[27]+.04,e[28]],pinch:true};
    frames(5,grab);
    assert.deepEqual([d[26],d[12],e[14]],[1,8,1],'a pinch on arrival grabs without shooting');
    frames(30,{...grab,gun:false});
    frames(10,grab);
    assert.deepEqual([Math.sign(e[26]),e[14],d[20]],[-side,1,0],'tracking recovers without switching hands');
    h.action('pause');
    frames(10);
    assert.ok(h.action('equip',0),'a smaller capacity must not underflow the old magazine');
    assert.deepEqual([d[12],d[13],e[1],e[14]],[2,2,0,0]);
    h.action('resume');
    frames(30);
    frames(1,{fire:true});
    frames(30);
    frames(1,{fire:true});
    frames(30);
    assert.deepEqual([d[26],d[12],e[1]],[3,0,1]);
    frames(4,grab);
    frames(5,{point:[...e.slice(29,32)],pinch:true});
    assert.deepEqual([d[12],e[1]],[2,1]);
    frames(160,{free:false});
    assert.deepEqual([d[12],e[0],e[1],d[14]],[2,0,0,0]);
    frames(155,{gun:false,free:false,fire:true});
    assert.deepEqual([h.phase,d[26]],[PHASE.pause,3]);
  }
});
