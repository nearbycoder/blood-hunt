import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open,observeSound} from './browser.mjs';

async function quest(t,options={}) {
  const {page,act,live} = await open(t,{width:1120,height:560,headset:true,...options});
  if (options.offline) {
    await act('offline','#guide');
    await act('offline-save','dialog');
    await page.waitForSelector('#guide .offline-link[data-mode="ready"]',{timeout:60000});
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('html[data-loaded]');
    await page.evaluate(async()=>{window.hunt=(await import('./js/main.js')).hunt;});
    assert.equal(await page.evaluate(()=>navigator.onLine),false);
  }
  await observeSound(page);
  await act('vr');
  await act('launch-vr','dialog');
  await page.waitForFunction(()=>hunt.x.input[3]===1 && hunt.x.input[312]===1);
  const frames = async () => {
    const start = await page.evaluate(()=>hunt.x.input[0]);
    await page.waitForFunction(s=>hunt.x.input[0] > s+.09,start);
  };
  const hold = async(key,down) => {
    await page.evaluate(([key,down])=>headset.controllers.right.updateButtonValue(key,down?1:0),[key,down]);
    await frames();
  };
  const click = async(key='trigger') => { await hold(key,true); await hold(key,false); };
  const aim = async (x,y,z=-2.179) => {
    await page.evaluate(([x,y,z])=>{
      // Lower seated height is compensated by the Blood rig. The ray goes
      // through a point on the sign from the calibrated hand position.
      const dx=x-.22, dy=y-1.36, dz=z+.36;
      const w=Math.hypot(dx,dy,dz)-dz;
      const k=1/Math.hypot(dy,dx,w);
      headset.controllers.right.quaternion.set(dy*k,-dx*k,0,w*k);
    },[x,y,z]);
  };
  const select = async (x,y) => { await aim(x,y); await frames(); await click(); };
  return {page,frames,hold,click,aim,select,live};
}

test('Quest 3 emulation renders stereo, hits a bird and serves the in-world menus', async t=>{
  const {page,frames,hold,click,aim,select,live} = await quest(t);
  const state=await page.evaluate(()=>({view:[...hunt.x.input.slice(2,6)],height:hunt.x.input[9],phase:hunt.phase}));
  assert.deepEqual(state.view,[2,1,2,90]);
  assert.ok(Math.abs(state.height-1.6)<.001, 'the player can start seated');
  assert.equal(state.phase,3);
  // IWER can report two poses while assigning the right eye zero pixels.
  // Sample the sign across the middle of each eye after the game draws.
  const eyes=await page.evaluate(async()=>{
    const session=headset.activeSession, layer=session.renderState.baseLayer;
    const space=await session.requestReferenceSpace('local');
    return new Promise(resolve=>session.requestAnimationFrame((_,frame)=>{
      const gl=layer.context;
      resolve(frame.getViewerPose(space).views.map(view=>{
        const {x,y,width,height}=layer.getViewport(view);
        const pixels=new Uint8Array(width*4);
        if (width) gl.readPixels(x,y+Math.floor(height/2),width,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return {eye:view.eye,x,width,colors:new Set(new Uint32Array(pixels.buffer)).size};
      }));
    }));
  });
  t.diagnostic(eyes.map(v=>v.eye+' eye '+v.width+' px, '+v.colors+' colors').join(' · '));
  assert.deepEqual(eyes.map(v=>v.eye),['left','right']);
  assert.ok(eyes[0].width===eyes[1].width && eyes[1].x>=eyes[0].width,JSON.stringify(eyes));
  assert.ok(eyes.every(v=>v.colors>4),JSON.stringify(eyes));
  await select(.492,1.44); // Armory
  await select(.85,2.03); // Next
  await select(.492,1.075); // Back
  await select(-.492,1.65); // Start
  await live();
  await hold('squeeze',true);
  assert.equal(await page.evaluate(()=>hunt.hud[20]),1);
  await page.waitForFunction(()=>hunt.hud[45]>.8);
  const xyz=await page.evaluate(()=>[...hunt.hud.slice(42,45)]);
  await aim(...xyz);
  await click();
  assert.equal(await page.evaluate(()=>hunt.hud[8]),1);
  await hold('squeeze',false);
  await click('a-button');
  await page.waitForFunction(()=>hunt.hud[14]>0);
  await click('b-button');
  assert.equal(await page.evaluate(()=>hunt.phase),3);
  await select(-.492,1.23); // Settings
  await select(-.492,1.52); // Guide voice
  await select(.492,1.52); // Sound effects
  assert.deepEqual(await page.evaluate(()=>[mix.guide,mix.effects,mix.music,hunt.save[15]&32772]),[false,false,true,32772]);
  await select(-.492,1.52);
  await select(.492,1.52);
  assert.equal(await page.evaluate(()=>mix.guide && mix.effects),true);
  await select(-.492,1.79); // Dock movement
  assert.equal(await page.evaluate(()=>hunt.save[4]),1);
  await select(.492,1.074);
  await select(-.492,1.65);
  await live();
  await page.evaluate(()=>headset.controllers.left.updateAxes('thumbstick',1,0));
  await page.waitForFunction(()=>hunt.x.input[8]>.15);
  await page.evaluate(()=>headset.controllers.left.updateAxes('thumbstick',0,0));
  await frames();
  await click('thumbstick');
  assert.ok(Math.abs(await page.evaluate(()=>hunt.x.input[8]))<.001);
  await select(.879,.72); // Ray pause
  assert.equal(await page.evaluate(()=>hunt.phase),3);
  await select(-.492,1.44); // Levels
  await select(.492,1.074); // Back
  await aim(0,1.025); // Exit via VR
  await page.evaluate(()=>headset.controllers.right.updateButtonValue('trigger',1));
  await page.waitForSelector('#theater',{state:'hidden'});
  assert.equal(await page.evaluate(()=>hunt.phase),0);
});

test('removing the controllers pauses play and ending the session returns to flat mode', async t=>{
  const {page,click,live,frames} = await quest(t);
  await page.waitForFunction(()=>window.mix && mix.beds.size===3 && peak()===0);
  await click('b-button');
  await live();
  await page.waitForFunction(()=>peak()>.001);
  await page.evaluate(()=>{
    headset.controllers.left.connected=false;
    headset.controllers.right.connected=false;
  });
  await page.waitForFunction(()=>hunt.phase===3);
  await page.waitForFunction(()=>peak()<.0001 && !mix.playing.size);
  await page.evaluate(()=>{
    headset.controllers.left.connected=true;
    headset.controllers.right.connected=true;
  });
  await frames();
  await page.evaluate(()=>document.querySelector('[data-action="exit-vr"]').click());
  await page.waitForSelector('.pause-card');
  await page.waitForFunction(()=>hunt.x.input[3]===0);
  assert.equal(await page.evaluate(()=>peak()<.0001),true);
  await page.click('[data-action="resume"]');
  await live();
  await page.waitForFunction(()=>peak()>.001 && mix.beds.size===3);
  assert.equal(await page.evaluate(()=>hunt.x.input[2]),1);
});

test('Quest jumps to a later act and tries its scenery without preload or lost time', async t => {
  const {page,select,hold} = await quest(t,{watchGrounds:true});
  assert.equal(await page.evaluate(()=>lakes.length),1);
  let release;
  const gate = new Promise(done=>{ release=done; });
  await page.route('**/art/bloodmoon.webp',async route=>{await gate;await route.continue();});
  try {
    await select(-.492,1.44); // Levels
    await select(.66,2.171); // Act III
    await select(-.85,1.98); // Last location of Act II
    await select(-.66,2.171); // Act I
    await select(-.85,1.98); // Previous wraps to the finale
    await select(0,1.074); // Test fire
    await page.waitForFunction(()=>hunt.hud[2]===17 && hunt.phase===1);
    await hold('trigger',true);
    await hold('trigger',false);
    assert.ok(await page.evaluate(()=>hunt.hud[3] > 2.3));
    assert.equal(await page.evaluate(()=>hunt.hud[26]),0);
  } finally { release(); }
  await page.waitForFunction(()=>hunt.phase===2);
  assert.deepEqual(await page.evaluate(()=>lakes.map(b=>Boolean(b.width))),[false,true]);
  assert.equal(await page.evaluate(()=>hunt.hud[1]),109);
  assert.equal(await page.evaluate(()=>hunt.hud[2]),17);
  assert.equal(await page.evaluate(()=>hunt.hud[39]),7,'Moon Reaver has full armor');
  assert.equal(await page.evaluate(()=>hunt.hud[28]),0);
});
test('Quest previews locked fox gear, equips a cap and switches back to the newest look',async t=>{
  const profile=Array(280).fill(0);
  profile.splice(0,13,2,128,1,0,0,1,0,0,0,0,4100,288,17);
  profile.fill(2,172,208);
  const {page,select,click}=await quest(t,{profile});
  const status=()=>page.evaluate(()=>[hunt.save[1],hunt.save[13],hunt.hud[36],hunt.hud[37]]);
  await select(.66,1.025); // Hunt log
  await select(-.66,1.074); // Fox gear
  await select(.74,1.66); // Outlaw hat is locked
  await select(-.66,1.074);
  assert.deepEqual(await status(),[128,0,2,2]);
  await select(-.74,1.66);
  await select(-.74,1.66);
  await select(-.66,1.074);
  assert.deepEqual(await status(),[128,2,2,1]);
  await select(0,1.074);
  assert.deepEqual(await status(),[128,0,2,2]);
  await click('b-button');
  await select(-.492,1.65);
  await page.waitForFunction(()=>hunt.phase===2);
});
test('the Quest hunt log can start offline and track armor hits in a legendary practice flight',async t=>{
  const {page,select,click,aim,hold,live}=await quest(t,{offline:true});
  await select(.66,1.025);
  await select(0,1.074);
  await select(.66,1.38);
  await live();
  await hold('squeeze',true);
  await page.waitForFunction(()=>hunt.hud[45]>.87 && hunt.hud[39]===7);
  await aim(...await page.evaluate(()=>[...hunt.hud.slice(42,45)]));
  await click();
  assert.equal(await page.evaluate(()=>hunt.hud[39]),6);
  assert.equal(await page.evaluate(()=>hunt.messages[hunt.hud[32]]),'Armor hit!');
  assert.equal(await page.evaluate(()=>hunt.hud[29]),1,'reflections wait for the slowed bird to arrive');
  assert.equal(await page.evaluate(()=>hunt.save[14]),0);
});
