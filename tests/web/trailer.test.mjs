import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';

test('The trailer plays on request and stops when a hunt starts',async t=>{
  const {page,act}=await open(t);
  const film=()=>page.evaluate(()=>{
    const v=document.querySelector('#trailer video');
    return {paused:v.paused,time:v.currentTime,length:v.duration,width:v.videoWidth,loaded:v.networkState===HTMLMediaElement.NETWORK_LOADING || v.readyState>0};
  });
  assert.equal((await film()).loaded,false,'The page must not fetch the video before a click');
  await page.evaluate(()=>{const v=document.querySelector('#trailer video'); v.muted=true; return v.play();});
  await page.waitForFunction(()=>document.querySelector('#trailer video').currentTime>.2);
  const playing=await film();
  assert.equal(playing.width,1920);
  assert.ok(playing.length>40);
  await act('play','.hero');
  await page.waitForSelector('.brief');
  assert.equal((await film()).paused,true);
});
