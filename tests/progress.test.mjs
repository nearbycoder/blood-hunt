import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pack,unpack,summary} from '../docs/js/progress.js';

test('progress links round-trip every stage, omitting device preferences', ()=>{
  const save=Array(280).fill(0);
  save.splice(0,13,2,9999999,4095,11,1,1,1,1,1,1,99999999,99999999,999999);
  save.fill(3,16,64);
  for (let i=0;i<=108;i++) {
    save[13]=i===108 ? 6 : 0;
    save[14]=(1<<Math.floor(i/36))-1;
    const expected=save.slice();
    expected.fill(0,4,10);
    const hash=pack(new Uint32Array(save));
    assert.ok(hash.length < 1200);
    const parsed=unpack(hash);
    assert.deepEqual(parsed,expected);
    assert.deepEqual(summary(parsed),{cleared:i,stars:i*3,zone:Math.min(17,i/6|0),weapons:12});
    if (i < 108) { save[64+i]=99999999; save[172+i]=3; }
  }
});

test('invalid, truncated, incompatible or altered snapshots never become profiles', ()=>{
  const save=Array(280).fill(0);
  save.splice(0,4,2,100,1,0);
  const link=pack(save);
  for (const broken of ['',link.slice(0,-4),link.replace('2.','3.'),link+'x','#save='+'-xx-'.repeat(501),pack(save.slice(0,119))])
    assert.equal(unpack(broken),null);
  for (const [index,n] of [[0,3],[1,10000000],[2,0],[3,1],[13,7],[14,8],[16,4],[171,2**32],[172,12],[279,4]]) {
    const data=save.slice(); data[index]=n;
    assert.equal(unpack(pack(data)),null);
  }
});
