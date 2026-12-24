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
