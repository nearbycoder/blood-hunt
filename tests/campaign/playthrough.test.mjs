import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from '../web/browser.mjs';

test('earn every star, legendary bird and upgrade from an empty browser profile',async t=>{
  const {page,act}=await open(t,{width:896,height:560});
  await act('sound','#nav');
  await page.evaluate(async()=>{
    const {project,PHASE}=await import('./js/game.js');
    const screen=document.querySelector('#world');
    // Step the animation clock. Aim via mouse motion and press the same Space
    // key as a keyboard player. The observer only reads the game snapshot.
    let previous=[], cooldown=0, clock=performance.now(), ticket=0;
    const aim=()=>{
      if (hunt.phase!==PHASE.play) { cooldown=0; previous=[]; return; }
      const d=hunt.hud;
      let chosen=-1,point,best=-1;
      cooldown--;
      for(let j=40;j<160;j+=10) {
        if (d[j]!==1) {previous[j]=null;continue;}
        const xy=project(hunt.x.input,...d.slice(j+2,j+5));
        const last=previous[j];
        previous[j]=xy;
        if (d[j+5]<.60 || !last) continue;
        const value=d[j+5]+(d[j+1]===4?2.3:0);
        const predicted=xy.map((p,i)=>p+.85*(p-last[i]));
        if (value<best || Math.abs(predicted[0])>.975 || Math.abs(predicted[1])>.86) continue;
        chosen=j;
        point=predicted;
        best=value;
      }
      if (chosen<0 || cooldown>0 || !d[12] || d[14]) return;
      const [x,y]=point;
      screen.dispatchEvent(new PointerEvent('pointermove',{isPrimary:true,bubbles:true,pointerType:'mouse',button:-1,
        clientX:(1+x)*innerWidth/2,clientY:(1-y)*innerHeight/2}));
      for(const type of ['keydown','keyup'])
        screen.dispatchEvent(new KeyboardEvent(type,{code:'Space',key:' ',bubbles:true,cancelable:true}));
      cooldown=3;
    };
    // Drive up to five 100 ms frames per repaint. Every step runs through
    // the browser's normal canvas renderer, game logic and HUD. Menu actions
    // and scene loads still go through real browser clicks and requests.
    const native=requestAnimationFrame.bind(window);
    const queue=new Map();
    window.requestAnimationFrame=cb=>{
      queue.set(++ticket,cb);
      return ticket;
    };
    window.cancelAnimationFrame=id=>queue.delete(id);
    function step(){
      const loops=hunt.phase===PHASE.play ? 5 : 2;
      for(let i=0;i<loops && queue.size;i++){
        const callbacks=Array.from(queue.values());
        queue.clear();
        clock+=100;
        aim();
        for (const fn of callbacks) fn(clock);
        if (hunt.phase===PHASE.results) break;
      }
      native(step);
    }
    native(step);
  });
  const saves=()=>page.evaluate(()=>[...hunt.save]);
  const shop=async (ids,max)=>{
    await act('shop','#overlay');
    for(const id of ids){
      await page.locator('dialog [data-action="weapon"][data-n="'+id+'"]').click();
      if (await page.locator('dialog [data-action="equip"]').count()) {
        await act('equip','dialog');
        assert.equal((await saves())[3],id);
      }
      if(max) for(const n of [0,1,2,3]) {
        const btn=page.locator('dialog [data-action="upgrade"][data-n="'+n+'"]');
        for(let k=0;k<3 && await btn.isEnabled();k++) await btn.click();
        assert.equal((await saves())[16+id*4+n],3);
      }
    }
    await act('close','dialog');
  };
  let totalBirds=0,shots=0,stars=0,missed=0;
  assert.equal((await saves())[1],0);
  await act('play','.hero');
  for (let level=1;level<=108;level++){
    await page.waitForFunction(id=>hunt.phase===4 && hunt.hud[1]===id,level-1,{timeout:70000});
    const stats=await page.evaluate(()=>[...hunt.hud]);
    const save=await saves();
    assert.equal(stats[21],1,'failed at '+level+' with '+stats[7]);
    assert.equal(stats[22],3,'missing stars at '+level);
    assert.equal(save[171+level],3,'save misses '+level);
    if(level%36===0) assert.equal(stats[39],-1,'legend escaped at '+level);
    totalBirds+=stats[8];shots+=stats[26];missed+=stats[6];stars+=stats[22];
    if (level%36===0) t.diagnostic(`Level ${level} cleared with ${stars} stars.`);

    if(level===1) await shop([1],false);
    if(level===5) await shop([3],false);
    if(level===15) await shop([7],false);
    if(level===30) await shop([10],true);
    if(level===47) await shop([11],true);
    if(level===94) await shop([0,1,2,3,4,5,6,7,8,9,10,11],true);
    if (level<108) await act('next','#overlay');
  }
  const profile=await saves();
  assert.equal(profile[2],4095);
  assert.equal(profile[14],7);
  assert.ok(profile.slice(16,64).every(x=>x===3));
  assert.ok(profile.slice(172).every(x=>x===3));
  await act('endless','#overlay');
  await page.waitForFunction(()=>hunt.hud[1]===108 && hunt.hud[8]>4);
  await act('pause','#hud');
  await act('home','#overlay');
  await page.reload();
  await page.waitForSelector('html[data-loaded]');
  assert.equal(await page.innerText('#star-total'),'324 / 324');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('blood-hunt/v2'))),profile);
  await act('log','.campaign-heading');
  await act('legends','dialog');
  assert.equal(await page.locator('dialog .trophies small').filter({hasText:/caught/i}).count(),3);
  t.diagnostic(`${totalBirds} ducks in ${shots} shots. ${missed} escaped. ${profile[1]} coins left after buying all upgrades.`);
});
