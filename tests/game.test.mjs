import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Experience} from '../docs/host/core.js';
import {Hunt, flatView, project, PHASE, ENDLESS, RANGE, ZONES} from '../docs/js/game.js';
import * as abi from '../docs/host/abi.js';

const bytes = readFileSync(new URL('../docs/hunt.wasm',import.meta.url));
const module = new WebAssembly.Module(bytes);
const boot = () => new Hunt(Experience.of(module));

function tick(h, {aspect=16/9, point=[0,0], keys=0, side=0, dt=1/30} = {}) {
  const {x} = h;
  const t = x.input[0] + dt;
  flatView(x.input, aspect);
  x.input[0] = t;
  x.input[1] = dt;
  x.input.set([point[0], point[1], keys, 0, side], abi.IN_DESKTOP);
  x.frame();
  h.read();
}

function sounds({x}) {
  const ids=[];
  for (let i=0;i<x.out[abi.OUT_EVENTS];i++) {
    const at=i*abi.EVENT_STRIDE;
    if (x.events[at]===abi.EVENT_SOUND) ids.push(x.events[at+1]);
  }
  return ids;
}

function target(h) {
  let best = -1;
  for (let i = 40; i < h.hud.length; i += 10) {
    if (h.hud[i] !== 1 || h.hud[i + 5] < .5) continue;
    if (best < 0 || h.hud[i + 5] > h.hud[best + 5]) best = i;
    if (h.hud[i + 1] === 4) { best = i; break; }
  }
  if (best < 0) return null;
  return project(h.x.input, ...h.hud.slice(best + 2, best + 5));
}

// Goes through the public ABI, using real projected positions and the same
// pointer pulses a mouse produces. No direct calls to the scoring code.
function hunt(h, stage, aspect = 16/9, stopAfter = Infinity) {
  assert.equal(h.action('start',stage), true);
  h.action('skip');
  for (let i = 0; i < 2400 && h.phase !== PHASE.results; i++) {
    const point = i % 9 === 0 && h.hud[8] < stopAfter && h.hud[12] ? target(h) : null;
    const shoot = point && Math.abs(point[0]) < .995 && Math.abs(point[1]) < .995;
    tick(h, { point:shoot ? point : [0,0], aspect, keys:shoot ? 4 : 0 });
    if (i % 15 === 0) {
      assert.ok(h.x.out[abi.OUT_INSTANCES] < h.x.maxInstances);
      assert.ok(h.hud[12] <= h.hud[13]);
      assert.ok(h.hud[19] >= 0 && h.hud[19] <= 1);
    }
  }
  assert.equal(h.phase,PHASE.results, 'hunt ended ' + stage);
}

test('the shipped module is standalone and its complete catalog is available', () => {
  assert.deepEqual(WebAssembly.Module.imports(module),[]);
  const h = boot();
  assert.equal(h.x.targetHz,90);
  assert.ok(h.x.wants & abi.WANT_VR);
  assert.ok(h.x.wants & abi.WANT_HANDS);
  assert.equal(h.zones.length, ZONES.length);
  assert.equal(new Set(h.zones).size,18);
  assert.equal(ENDLESS,108);
  assert.equal(new Set(h.stages.map(s=>s.rule)).size,16);
  assert.ok(h.stages.every(s=>s.objective && s.unit));
  assert.equal(new Set(h.stages.map(s=>s.name)).size,RANGE+1);
  assert.equal(new Set(h.guns).size,12);
  assert.equal(h.mods.length,4);
  assert.equal(h.next,0);
  assert.equal(h.save[4],0, 'stationary by default');
  assert.equal(h.action('start',1),false);
  assert.equal(h.action('start',RANGE),false);
  assert.equal(h.action('equip',1),false);
  assert.equal(h.action('upgrade',0),false);
});

test('two full Vs keep both wings and their outlines in budget, with either glove', () => {
  for (const left of [0,1]) {
    const h=boot(), {x}=h, profile=[...h.save];
    profile[8]=left;
    profile.fill(3,172,208);
    h.restore(profile);
    assert.ok(h.action('start',36));
    h.action('skip');
    for (let i=0;i<95;i++) tick(h,{dt:.05});
    assert.equal(h.hud[29],10,'two flights over Sunflower Basin');
    const narrow=x.out[abi.OUT_TRIANGLES];
    assert.ok(narrow < 145000 && x.out[abi.OUT_DRAWS] <= 42);
    for (let i=0;i<x.out[abi.OUT_INSTANCES];i++) {
      assert.ok(x.inst[i*abi.INSTANCE_STRIDE+abi.INST_SCALE]>=0,'the glove keeps outward winding');
    }
    x.sync({setMesh(){},streamMesh(){},setMaterials(){}});
    const parts=[0,0];
    for (let i=0;i<x.out[abi.OUT_DRAWS];i++) {
      const draw=i*abi.DRAW_STRIDE;
      const mat=x.draws[draw+abi.DRAW_MATERIAL]*abi.MATERIAL_STRIDE;
      const shade=x.materials[mat+abi.MAT_SHADE];
      if ((shade===96 || shade===99) && x.materials[mat+abi.MAT_PARAMS+1]===1) {
        parts[Number(shade===99)]+=x.draws[draw+abi.DRAW_COUNT];
      }
    }
    assert.deepEqual(parts,[50,50],'a body, two shoulders and two wrists per pass');
    tick(h,{aspect:21/9,dt:0});
    const wide=x.out[abi.OUT_TRIANGLES];
    assert.ok(wide>narrow+30000 && wide<185000,'the side banks return at wide angles');
    tick(h,{dt:0});
    assert.equal(x.out[abi.OUT_TRIANGLES],narrow);
  }
});

test('the fixed flat view misses every side bank, even at full strafe and wind', () => {
  const h=boot(), {x}=h;
  tick(h,{aspect:1/(1.12*.49)});
  // Uploading the meshes can grow the Wasm memory.
  const v=x.input.slice(abi.IN_VIEWS,abi.IN_VIEWS+abi.VIEW_STRIDE);
  let banks=0;
  x.sync({streamMesh(){},setMaterials(){},setMesh(id,vertices,indices) {
    if (vertices[7]!==6) return; // Each bank begins with the soil strip.
    banks++;
    const stride=abi.VERTEX_STRIDE;
    for (let i=0;i<indices.length;i+=3) {
      // A whole triangle must be behind the eye or on the same side.
      let behind=true, left=true, right=true;
      for (let j=i;j<i+3;j++) {
        const at=indices[j]*stride, x=vertices[at], y=vertices[at+1], z=vertices[at+2];
        const leaf=vertices[at+7]===5 ? Math.max(0,y) : 0;
        const depth=-(v[6]*y+v[10]*(z-.035*leaf)+v[14]);
        const edge=depth/v[16]+1.35+.061*leaf;
        behind &&= depth<0;
        left &&= x < -edge;
        right &&= x > edge;
      }
      assert.ok(behind || left || right,'bank '+id+' reaches the flat view');
    }
  }});
  assert.equal(banks,11);
});

test('win every level with the starting gun via desktop and portrait projections', () => {
  const h = boot();
  let saves=0;
  h.onsave = () => saves++;
  for (let level=0; level<ENDLESS; level++) {
    assert.equal(h.next,level);
    hunt(h,level, [16/9,390/844,1,21/9][level%4]);
    const d=h.hud;
    assert.equal(d[21],1, h.current.name + ' ' + d[7] + '/' + h.current.goal);
    assert.equal(d[2],Math.floor(level/6));
    assert.equal(d[22],3, h.current.name+' medals');
    assert.deepEqual(sounds(h).filter(id=>id>=120),[126],'one three-star guide line');
    assert.equal(d[39],(level+1)%36===0 ? -1 : 0,'the act boss is caught on the final level only');
    assert.equal(h.best(level),d[9]);
    assert.equal(h.stars(level),d[22]);
    assert.equal(d[38],({2:1,35:2,71:3,107:5})[level] || 0,'only new fox rewards are announced');
    assert.equal(d[37],d[36],'the fox wears the highest reward by default');
    const balance=h.save[1];
    tick(h);
    assert.equal(h.save[1],balance,'awarded once');
  }
  assert.equal(saves,ENDLESS);
  assert.equal(h.save[14],7,'all three legends are in the collection');
  assert.equal(h.hud[31],ENDLESS);
  const copy = boot();
  copy.restore([...h.save]);
  assert.deepEqual(copy.save,h.save);
  assert.equal(copy.next,ENDLESS-1);
});

test('no unlock on failure, endless score persists separately', () => {
  const h = boot();
  hunt(h,0,16/9,2);
  assert.deepEqual(sounds(h).filter(id=>id>=120),[128],'one loss line');
  assert.equal(h.hud[21],0);
  assert.equal(h.next,0);
  assert.equal(h.stars(0),0);
  assert.equal(h.save[1],14);
  hunt(h,ENDLESS,16/9,16);
  assert.deepEqual(sounds(h).filter(id=>id>=120),[],'no campaign result in Endless');
  assert.equal(h.hud[6],5);
  assert.equal(h.hud[8],16);
  assert.ok(h.save[10]>0);
  assert.equal(h.save[10],h.hud[9]);
  assert.equal(h.next,0);
  assert.equal(h.save[11],18);
});

test('the guide calls each arriving legend once and a timed reload never adds a late latch',()=>{
  for(let act=0;act<3;act++) {
    const h=boot(), calls=[];
    h.action('practice',(act*6+5)*12);
    h.action('skip');
    for(let i=0;i<330;i++) {
      tick(h);
      calls.push(...sounds(h).filter(id=>id>=120));
    }
    assert.deepEqual(calls,[123+act]);
  }
  const h=boot();
  h.action('start',0);
  h.action('skip');
  tick(h);
  tick(h,{keys:4});
  h.action('reload');
  tick(h);
  assert.ok(sounds(h).includes(121));
  while(h.hud[14]>.41) tick(h);
  h.action('reload');
  tick(h);
  assert.ok(sounds(h).includes(88),'clean load bell');
  assert.equal(h.hud[12],2);
  for(let i=0;i<40;i++) {
    assert.ok(!sounds(h).includes(107),'no automatic click on top of a timed close');
    tick(h);
  }
});

test('local voice and effects bits coexist with reload, table, dares and the master sound setting',()=>{
  const h=boot(), data=[...h.save];
  data[15]=(29<<16)|0x7ffb;
  assert.ok(h.restore(data));
  for(const [name,bit] of [['guide',4],['effects',32768]]) {
    assert.ok(h.action(name,false));
    assert.equal(h.save[15],data[15]|bit);
    h.action('audio',false);
    const copy=boot();
    assert.ok(copy.restore([...h.save]));
    assert.deepEqual(copy.save,h.save);
    h.action('audio',true);
    h.action(name,true);
    assert.deepEqual([...h.save],data);
  }
});

test('Whiteout settles one dare per win and a failed retry preserves the saved clear', () => {
  const h=boot(), profile=[...h.save];
  profile.fill(2,172,182);
  h.restore(profile);
  hunt(h,10);
  // Eighteen catches including two golds, three stars, lake two and the dare.
  const payment=18*7 + 2*12 + 3*18 + 45 + 25;
  assert.equal(h.words(2),'Dare +25 coins');
  assert.equal(h.hud[23],payment);
  assert.equal(h.save[1],payment);
  assert.equal(h.extra[20],1);
  assert.equal(h.next,11);
  const saved=[...h.save], record=h.best(10);
  for (let i=0;i<90;i++) tick(h,{keys:4});
  assert.deepEqual([...h.save],saved);

  const back=boot();
  assert.ok(back.restore(saved));
  hunt(back,10,16/9,0);
  assert.equal(back.words(2),'Dare missed');
  assert.equal(back.hud[23],0);
  assert.deepEqual([...back.save],saved);
  assert.equal(back.best(10),record);
  assert.equal(back.stars(10),3);
  assert.equal(back.next,11);
  hunt(back,10);
  assert.equal(back.hud[23],payment);
  assert.equal(back.save[1],2*payment);
  assert.equal(back.extra[20],2);
  assert.equal(back.best(10),Math.max(record,back.hud[9]));

  const full=boot();
  saved[1]=9999998;
  full.restore(saved);
  hunt(full,10);
  assert.equal(full.save[1],9999999);
  assert.equal(full.hud[23],1,'only the last available coin fits');
  hunt(full,10);
  assert.equal(full.hud[23],0);
  assert.equal(full.extra[20],3,'the dare still counts with a full bank');
});

test('a changed loadout can replace a doubles dare only during the briefing', () => {
  const h=boot(), profile=[...h.save];
  profile[2]=9;
  profile.fill(3,172,186);
  h.restore(profile);
  h.action('start',14);
  assert.match(h.words(0),/two with one shot/);
  h.action('pause');
  assert.ok(h.action('equip',3));
  h.action('resume');
  assert.match(h.words(0),/within a second/);
  assert.match(h.words(2),/Quick catches\s+0\/2/);
  h.action('skip');
  tick(h);
  assert.equal(h.phase,PHASE.play);
  h.action('pause');
  assert.ok(h.action('equip',0));
  h.action('resume');
  assert.match(h.words(0),/within a second/);
});

test('all 144 upgrades are priced, applied and saved independently', () => {
  const h = boot();
  const data=[...h.save]; data[1]=40000; h.restore(data);
  for (let gun=0;gun<h.guns.length;gun++) {
    const info=h.info(3,gun);
    const before=h.save[1];
    assert.ok(h.action('equip',gun));
    assert.equal(h.save[1],before-info[0]);
    assert.ok(h.action('equip',gun));
    assert.equal(h.save[1],before-info[0]);
    for (let mod=0;mod<4;mod++) {
      for (let rank=0;rank<3;rank++) {
        const stats = h.info(3,gun);
        assert.equal(stats[8+mod],rank);
        assert.ok(stats[12+mod]>0);
        const coins=h.save[1];
        assert.ok(h.action('upgrade',mod));
        assert.equal(h.save[1],coins-stats[12+mod]);
      }
      assert.equal(h.action('upgrade',mod),false);
    }
    const better=h.info(3,gun);
    assert.equal(better[1], info[1]+3);
    assert.ok(better[2] < info[2] && better[3] < info[3] && better[4] > info[4]);
  }
  assert.ok(h.save.slice(16,64).every(n=>n===3));
  assert.equal(h.save[2],4095);
  assert.equal(h.action('upgrade',4),false);
  assert.equal(h.action('equip',12),false);
  const copy=boot();
  copy.restore([...h.save]);
  assert.deepEqual(copy.save,h.save);
});

test('malformed, incompatible or out of range saves are ignored or clamped', () => {
  const h=boot(), pristine=h.save.slice();
  h.restore(null); h.restore([1,2]); h.restore(Array(120).fill(NaN));
  h.restore(Array(120).fill(3));
  assert.deepEqual(h.save,pristine);
  const data = Array(120).fill(0xffffffff);
  data[0]=1;data[2]=0;
  h.restore(data);
  assert.equal(h.save[2],1);
  assert.equal(h.save[3],0);
  assert.equal(h.save[1],9999999);
  assert.ok(h.save.slice(16,64).every(n=>n<=3));
});

test('the original 36-level save migrates without sharing a slot with new content', () => {
  const h=boot();
  const old=Array(120).fill(0);
  old.splice(0,13,1,5299,0xff,7,1,0,1,0,1,1,3300,42,14);
  for (let i=16;i<48;i++) old[i]=i%4;
  for (let i=0;i<36;i++) { old[48+i]=i*30+70; old[84+i]=1+i%3; }
  assert.equal(h.restore(old),true);
  assert.equal(h.save[0],2);
  assert.deepEqual([...h.save.slice(1,48)],old.slice(1,48));
  assert.ok(h.save.slice(48,64).every(n=>n===0));
  for (let i=0;i<ENDLESS;i++) {
    assert.equal(h.best(i),i<36?old[48+i]:0);
    assert.equal(h.stars(i),i<36?old[84+i]:0);
  }
  assert.equal(h.next,36);
  hunt(h,36);
  assert.equal(h.stars(36),3);
  assert.equal(h.next,37);
  const copy = boot();
  assert.equal(copy.restore([...h.save]),true);
  assert.deepEqual(copy.save,h.save);
  old.fill(0,89);
  assert.equal(copy.restore(old),true);
  assert.equal(copy.next,5);
  assert.equal(copy.stars(36),0);
});

test('pause, reload, focus and seated movement keep their invariants', () => {
  const h = boot();
  h.action('start',0); h.action('skip');
  for(let i=0;i<30;i++) tick(h,{side:1});
  assert.equal(h.x.input[abi.IN_HEAD],0);
  h.action('moving',1);
  for(let i=0;i<90;i++) tick(h,{side:1,keys:2});
  assert.equal(h.hud[20],1);
  assert.ok(h.hud[19]<0.1);
  assert.ok(h.x.input[abi.IN_HEAD] > 1 && h.x.input[abi.IN_HEAD] < 1.351);
  h.action('moving',0); tick(h);
  assert.equal(h.x.input[abi.IN_HEAD],0);
  tick(h,{point:target(h),keys:4});
  assert.equal(h.hud[12],1);
  assert.equal(h.hud[7],1);
  assert.equal(h.action('equip',0),false);
  h.action('reload');
  tick(h);
  assert.ok(h.hud[14] > .9);
  h.action('pause');
  const then=h.hud.slice();
  for(let i=0;i<42;i++) tick(h,{keys:7});
  assert.deepEqual(h.hud,then);
  h.action('resume');
  for(let i=0;i<35;i++) tick(h);
  assert.equal(h.hud[12],2);
  assert.equal(h.hud[14],0);
});

test('a field test can borrow any weapon without changing the profile', () => {
  const h=boot(), initial=h.save.slice();
  assert.equal(h.action('start',RANGE),false);
  assert.equal(h.action('practice',ZONES.length * h.guns.length),false);
  for (let trial=0;trial<ZONES.length * h.guns.length;trial++) {
    assert.equal(h.action('practice',trial),true);
    assert.equal(h.hud[1],RANGE);
    assert.equal(h.hud[2],Math.floor(trial/h.guns.length));
    assert.equal(h.hud[28],trial%h.guns.length);
    assert.equal(h.hud[12],h.info(3,trial%h.guns.length)[1]);
    h.action('skip');
    tick(h);
    const legend=h.legends.find(b=>b.zone===h.hud[2]);
    assert.equal(h.hud[39],legend?.armour ?? 0);
    for (let i=0;i<240 && h.phase!==PHASE.results;i++) {
      const point=target(h);
      tick(h,{dt:.1,keys:point?4:0,point:point || [0,0]});
    }
    assert.equal(h.phase,PHASE.results);
    assert.ok(h.hud[8]>0);
    assert.equal(h.hud[39],legend ? -1 : 0,'every gun can catch each bonus bird');
    assert.equal(h.hud[23],0);
    assert.deepEqual(h.save,initial);
  }
  h.action('start',0);
  assert.equal(h.hud[28],0);
  h.action('skip');
  tick(h);
  h.action('pause');
  assert.equal(h.action('practice',7),false,'cannot overwrite an active campaign run');
});
test('earned fox gear follows the save or a chosen favourite and costs no coins',()=>{
  const h=boot();
  assert.equal(new Set(h.looks.map(look=>look.name)).size,6);
  const profile=[...h.save];
  profile[1]=25;
  profile[13]=6; // The save cannot select a locked look.
  assert.ok(h.restore(profile));
  assert.equal(h.save[13],0);
  for (const [cleared,per,earned] of [[0,0,0],[8,1,0],[9,1,1],[36,1,2],[72,1,3],[108,2,4],[108,3,5]]) {
    profile.fill(per,172,172+cleared);
    profile[13]=0;
    assert.ok(h.restore(profile));
    assert.equal(h.hud[36],earned);
    assert.equal(h.hud[37],earned);
    assert.equal(h.action('style',earned+2),false);
    for(let n=0;n<=earned;n++){
      assert.ok(h.action('style',n+1));
      assert.equal(h.hud[37],n);
      assert.equal(h.save[13],n+1);
    }
    assert.equal(h.save[1],25);
  }
  assert.ok(h.action('style',3));
  assert.ok(h.restore([...h.save]));
  assert.equal(h.hud[37],2);
  assert.ok(h.action('style',0));
  assert.equal(h.hud[37],5);
  assert.ok(h.action('start',0));
  assert.equal(h.action('style',1),false);
});
test('rotating a phone refits ordinary and legendary birds that are already in flight',()=>{
  for (const zone of [0,5,11,17]) for (const side of [-1,0,1]) {
    const h=boot(), wide=844/390, narrow=390/844;
    h.action('moving',Number(!!side));
    assert.ok(h.action('practice',zone*h.guns.length));
    h.action('skip');
    for (let i=0;i<22;i++) tick(h,{aspect:wide,side});
    const onScreen=()=>{
      const point=target(h);
      assert.ok(point && Math.abs(point[0])<.98 && Math.abs(point[1])<.98,
        'ground '+zone+', movement '+side+', projected position '+point);
      return point;
    };
    onScreen();
    tick(h,{aspect:narrow,side});
    onScreen();
    tick(h,{aspect:narrow,side});
    const point=onScreen();
    tick(h,{aspect:narrow,side,point,keys:4});
    assert.equal(h.hud[24],100,'still hittable using the same on-screen projection');
    if (zone) {
      tick(h,{aspect:wide,side});
      onScreen();
    }
  }
});

test('a reload tap uses the visible meter and never queues a stray shot',()=>{
  for(const progress of [.75,.95,.99]) {
    const h=boot();
    h.action('start',0);
    h.action('skip');
    tick(h);
    tick(h,{keys:4});
    h.action('reload');
    while (1-h.hud[14]<progress) tick(h,{dt:.005});
    assert.ok(h.hud[14]>0);
    tick(h,{keys:4,dt:.1});
    for(let i=0;i<8;i++)tick(h);
    assert.deepEqual([h.hud[12],h.hud[26],h.extra[12]],[2,1,Number(progress===.75)]);
  }
});
