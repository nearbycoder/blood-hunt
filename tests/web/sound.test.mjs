import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';

test('the browser decodes all clips, crossfades one act at a time and honors mute', async t => {
  const {page}=await open(t);
  await page.evaluate(async()=>{
    const {Sound}=await import('./js/sound.js');
    const {PHASE}=await import('./js/game.js');
    const sound=window.sound=new Sound();
    const profile=window.profile={save:hunt.save.slice(),hud:hunt.hud.slice(),phase:PHASE.play};
    const sources=window.sources=[];
    const source=sound.source.bind(sound);
    sound.source=(buffer,...args)=>{
      const node=source(buffer,...args);
      const clip={isLoop:!!args[3],stopped:false,duration:buffer.duration};
      sources.push(clip);
      const stop=node.stop;
      node.stop=at=>{clip.stopped=true;stop(at);};
      return node;
    };
    sound.unlock();
    sound.update(profile);
  });
  await page.waitForFunction(()=>sound.buffers.size===42 && sound.beds.size===2);
  assert.equal(await page.evaluate(()=>sound.track),'trail');
  for (const [zone,name] of [[7,'frontier'],[17,'legends']]) {
    const count=await page.evaluate(zone=>{
      profile.hud[2]=zone;
      const n=sources.length;
      sound.update(profile);
      return n;
    },zone);
    await page.waitForFunction(n=>sources.length===n+1,count);
    assert.equal(await page.evaluate(()=>sound.track),name);
    assert.equal(await page.evaluate(()=>sources.filter(s=>s.isLoop&&!s.stopped).length),2);
    assert.equal(await page.evaluate(()=>sound.beds.get('score').target),.18);
  }
  const mix=await page.evaluate(()=>{
    for(let id=73;id<=77;id++) sound.play(id);
    const fx=sources.filter(s=>!s.isLoop);
    profile.save[7]=0;
    sound.update(profile);
    const music=sound.beds.get('score').target, marsh=sound.beds.get('marsh').target;
    profile.save[6]=0;
    sound.update(profile);
    sound.play(64);
    return [fx.length, music, marsh, sound.lastMaster, sources.filter(s=>!s.isLoop).length];
  });
  assert.deepEqual(mix,[5,0,.24,0,5]);
});
test('a saved mute skips audio downloads until the player turns sound on', async t=>{
  const profile=Array(280).fill(0);
  profile.splice(0,8,2,0,1,0,0,1,0,1);
  const {page,act,live}=await open(t,{profile});
  const requests=[];
  page.on('request',request=>{
    if (request.url().endsWith('.mp3')) requests.push(request.url());
  });
  await act('play','.hero');
  await live();
  assert.equal(requests.length,0);
  const trail=page.waitForResponse(r=>r.url().endsWith('/trail.mp3'));
  const effect=page.waitForResponse(r=>r.url().endsWith('/blast.mp3'));
  await act('sound','#hud');
  await Promise.all([trail,effect]);
  assert.equal(new Set(requests).size,44);
  await act('sound','#hud');
  await act('sound','#hud');
  assert.equal(requests.length,44);
});
