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
  await page.waitForFunction(()=>sound.buffers.size===14 && sound.beds.size===2);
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
