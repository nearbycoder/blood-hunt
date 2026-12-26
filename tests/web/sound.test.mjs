import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open,observeSound} from './browser.mjs';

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
  await page.waitForFunction(()=>sound.buffers.size===58 && sound.beds.size===3);
  assert.equal(await page.evaluate(()=>sound.track),'jetty');
  assert.equal(await page.evaluate(()=>[...sound.buffers.keys()].filter(s=>s.startsWith('guide-')).length),9);
  assert.deepEqual(await page.evaluate(()=>{
    const levels=[];
    profile.extra=[];
    for(const gust of [0,1]) {
      profile.extra[10]=gust;
      sound.update(profile);
      levels.push(sound.beds.get('lake-wind').target);
    }
    profile.hud[20]=1;
    sound.update(profile);
    levels.push(sound.beds.get('score').target,sound.lastTone);
    profile.hud[20]=0;
    sound.update(profile);
    return levels;
  }),[.085,.22,.08,620]);
  for (const [zone,name] of [[1,'trail'],[7,'frontier'],[17,'legends']]) {
    const count=await page.evaluate(zone=>{
      profile.hud[2]=zone;
      const n=sources.length;
      sound.update(profile);
      return n;
    },zone);
    await page.waitForFunction(n=>sources.length===n+1,count);
    assert.equal(await page.evaluate(()=>sound.track),name);
    assert.equal(await page.evaluate(()=>sources.filter(s=>s.isLoop&&!s.stopped).length),3);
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
  const rapid=await page.evaluate(()=>{
    profile.save[6]=1;
    sound.update(profile);
    for(let i=0;i<14;i++) sound.play(104,.44);
    const count=sound.playing.size;
    sound.update(profile,true);
    return [count,sound.playing.size,sound.lastMaster];
  });
  assert.deepEqual(rapid,[3,0,0]);
});

test('a live flock pans, reloads finish once, and a blurred or restarted game has no old voices',async t=>{
  const {page,act,live,shot}=await open(t);
  await observeSound(page);
  assert.equal(await page.evaluate(()=>!window.peak && !performance.getEntriesByType('resource').some(r=>r.name.endsWith('.mp3'))),true);
  await act('play','.hero');
  await live();
  await page.waitForFunction(()=>window.mix && peak()>.001 && [...mix.playing].some(n=>n.name==='duck' && n.slot>=0));
  await page.evaluate(()=>{
    window.call=[...mix.playing].find(n=>n.name==='duck');
    window.startPan=call.pan.value;
  });
  await page.waitForFunction(()=>Math.abs(call.pan.value-startPan)>.025);
  assert.ok(await page.evaluate(()=>clips.includes('wings') && clips.some(n=>n==='takeoff'||n==='flyby')));
  await shot();
  await page.waitForFunction(()=>hunt.hud[12]===1);
  await page.keyboard.press('r');
  await page.waitForFunction(()=>mix.speaker?.name==='guide-bar');
  assert.deepEqual(await page.evaluate(()=>[mix.fx.target,mix.score.target]),[.32,.34]);
  await page.waitForFunction(()=>hunt.hud[12]===2 && clips.includes('reload-done'));
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await page.waitForFunction(()=>hunt.phase===3 && !mix.playing.size && peak()<.0001);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await act('retry','#overlay');
  await live();
  await shot();
  await page.waitForFunction(()=>hunt.hud[12]===1);
  await act('reload','#hud');
  await page.waitForFunction(()=>hunt.hud[12]===2);
  assert.deepEqual(await page.evaluate(()=>[mix.beds.size,clips.filter(n=>n==='guide-bar').length,
    clips.filter(n=>n==='reload-done').length,peak()>.001]),[3,1,2,true]);
  await act('sound','#hud');
  await page.waitForFunction(()=>!mix.playing.size && peak()<.0001);
});

test('muting music during a legend cannot be undone by its scheduled fade',async t=>{
  const {page}=await open(t);
  await observeSound(page);
  await page.locator('.trophies button').nth(1).click();
  await page.waitForFunction(()=>clips.includes('guide-sun-king') && peak()>.01);
  await page.evaluate(()=>hunt.action('music',false));
  await page.waitForFunction(()=>hunt.extra[24]>1.8 && [...mix.playing].some(n=>n.name==='duck'));
  const data=await page.evaluate(()=>{
    const call=[...mix.playing].find(n=>n.name==='duck');
    return [mix.score.gain.value<.0001,mix.beds.get('score').gain.value<.0001,
      hunt.hud[call.slot+1],clips.filter(n=>n.startsWith('guide-'))];
  });
  assert.deepEqual(data,[true,true,8,['guide-sun-king']]);
  await page.evaluate(()=>hunt.action('effects',false));
  await page.waitForFunction(()=>!mix.speaker && peak()<.0001);
  assert.equal(await page.evaluate(()=>mix.playing.size),0);
});

test('a phone can play the guide alone and restore the independent switches', async t=>{
  const {page,act,live}=await open(t,{width:390,height:844,phone:true});
  await act('settings');
  await page.tap('[data-pref="music"]');
  await page.tap('[data-pref="effects"]');
  await act('close','dialog');
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  await page.evaluate(async()=>{window.hunt=(await import('./js/main.js')).hunt;});
  await observeSound(page);
  await act('settings');
  for(const [id,on] of [['audio',true],['music',false],['guide',true],['effects',false]])
    assert.equal(await page.getAttribute('[data-pref="'+id+'"]','aria-checked'),String(on));
  await act('close','dialog');
  await act('lesson','.hero');
  await live();
  await page.waitForFunction(()=>window.peak && peak()>.01);
  assert.deepEqual(await page.evaluate(()=>[mix.beds.size,mix.buffers.size,clips]),[0,9,['guide-aim']]);
  assert.match(await page.innerText('.callout'),/wooden duck/i);
  await act('pause','#hud');
  await page.waitForFunction(()=>!mix.speaker && peak()<.0001);
  await act('settings','#overlay');
  await page.tap('[data-pref="guide"]');
  await act('close','dialog');
  await act('resume','#overlay');
  await live();
  assert.deepEqual(await page.evaluate(()=>[mix.guide,mix.effects,mix.music,peak()<.0001]),[false,false,false,true]);
});

test('a missing AudioContext leaves lessons and hunting playable',async t=>{
  const {page,act,live,shot}=await open(t);
  await page.evaluate(()=>{window.AudioContext=undefined;});
  await act('lesson','.hero');
  await live();
  await shot();
  await page.waitForFunction(()=>hunt.extra[11]===1);
  await shot();
  await page.waitForFunction(()=>hunt.extra[11]===7);
  assert.match(await page.innerText('.callout'),/Shift/i);
});

test('a bad clip never arrives late and a new run retries it just once',async t=>{
  const {page,act,live}=await open(t);
  let requests=0;
  await page.route('**/guide-aim.mp3',async route=>{
    if (++requests===1) await route.fulfill({contentType:'audio/mpeg',body:'truncated'});
    else await route.continue();
  });
  await observeSound(page);
  await act('lesson','.hero');
  await live();
  await page.waitForFunction(()=>mix.failed.has('guide-aim') && hunt.hud[45]>.3);
  assert.match(await page.innerText('.callout'),/wooden duck/i);
  assert.equal(requests,1);
  assert.equal(await page.evaluate(()=>clips.includes('guide-aim')),false);
  await act('pause','#hud');
  await act('retry','#overlay');
  await live();
  await page.waitForFunction(()=>mix.speaker?.name==='guide-aim' && peak()>.01);
  assert.deepEqual(await page.evaluate(()=>[mix.failed.size,clips.filter(c=>c==='guide-aim').length]),[0,1]);
  assert.equal(requests,2);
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
  const music=page.waitForResponse(r=>r.url().endsWith('/jetty.mp3'));
  const effect=page.waitForResponse(r=>r.url().endsWith('/blast.mp3'));
  await act('sound','#hud');
  await Promise.all([music,effect]);
  assert.equal(new Set(requests).size,61);
  await act('sound','#hud');
  await act('sound','#hud');
  assert.equal(requests.length,61);
});
