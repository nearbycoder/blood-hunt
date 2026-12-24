// Capture the trailer from the running game. Every frame is real play, stepped
// on a virtual clock so nothing drops. An autopilot holds the mouse, or the
// controllers of an emulated Quest 3. Needs Chrome and FFmpeg.
//   node tools/trailer.mjs [work folder] [shot,shot, or "cut" to only edit]
import {chromium} from 'playwright-core';
import {mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {serve} from './serve.mjs';

const FPS=30;
const work=process.argv[2] || '.work/trailer';
const only=process.argv[3]?.split(',');
mkdirSync(work,{recursive:true});
const server=await serve();
const url='http://127.0.0.1:'+server.address().port+'/blood-hunt/';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const save=(cleared,gun,extra=1)=>{
  const s=Array(280).fill(0);
  s.splice(0,8,2,5000,4095,gun,0,1,1,1);
  s[15]=extra;
  s.fill(2,172,172+cleared);
  return s;
};

// Name, seconds, cleared levels, gun, headset, setup and what the player does.
const shots=[
  {name:'dock',time:4.0,cleared:0,gun:0,vr:true,go:'start',value:0,skip:2.1,play:'vrhunt'},
  {name:'load',time:7.4,cleared:7,gun:0,vr:true,go:'practice',value:7*12,skip:1.2,play:'load'},
  {name:'vee',time:3.4,cleared:60,gun:1,go:'start',value:60,skip:1.0,play:'hunt'},
  {name:'maple',time:3.0,cleared:49,gun:3,go:'start',value:49,skip:1.3,play:'hunt'},
  {name:'aurora',time:3.0,cleared:28,gun:4,go:'start',value:28,skip:1.4,play:'hunt'},
  {name:'coral',time:3.0,cleared:42,gun:8,go:'start',value:42,skip:1.4,play:'hunt'},
  {name:'storm',time:3.2,cleared:75,gun:10,go:'start',value:75,skip:1.6,play:'hunt'},
  {name:'cinder',time:3.6,cleared:108,gun:5,go:'practice',value:0,skip:.9,play:'boss'},
  {name:'sun',time:4.0,cleared:108,gun:9,go:'practice',value:36,skip:1.0,play:'boss'},
  {name:'moon',time:4.8,cleared:108,gun:11,go:'practice',value:72,skip:1.0,play:'boss'},
].filter(s=>!only || only.includes(s.name));

async function film(shot) {
  const size={width:1920,height:1080};
  const context=await browser.newContext({viewport:size});
  const page=await context.newPage();
  page.on('pageerror',e=>console.error(shot.name,e.message));
  await page.addInitScript(s=>localStorage.setItem('blood-hunt/v2',JSON.stringify(s)),save(shot.cleared,shot.gun));
  await page.addInitScript(()=>{
    const real=requestAnimationFrame.bind(window), now=performance.now.bind(performance);
    let queue=[], clock=0, manual=false;
    performance.now=()=>manual ? clock : now();
    window.requestAnimationFrame=f=>manual ? queue.push(f) : real(t=>manual ? queue.push(f) : f(t));
    window.takeover=()=>{ clock=now(); manual=true; };
    window.step=ms=>{ clock+=ms; const run=queue; queue=[]; for (const f of run) f(clock); };
  });
  if (shot.vr) await page.addInitScript({content:readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+`;
    window.headset=new IWER.XRDevice(IWER.metaQuest3); headset.installRuntime({forceInstall:true});
    headset.position.set(0,1.22,0); headset.fovy=1.12;
    window.R=headset.controllers.right; window.L=headset.controllers.left;
    R.position.set(.17,1.02,-.34); L.position.set(-.26,.86,-.25);`});
  await page.goto(url);
  await page.waitForSelector('html[data-loaded]');
  await page.evaluate(async()=>{
    const {hunt}=await import('./js/main.js'), {project}=await import('./js/game.js'), {Sound}=await import('./js/sound.js');
    Object.assign(window,{h:hunt,project,cues:[],frame:0});
    const play=Sound.prototype.play;
    Sound.prototype.play=function(...a) { cues.push([frame,...a]); return play.apply(this,a); };
    // The oldest bird on screen that has cleared the water.
    window.pick=age=>{
      let best=-1;
      for (let i=40;i<160;i+=10)
        if (h.hud[i]===1 && h.hud[i+1]!==11 && h.hud[i+1]!==10 && h.hud[i+5]>age && (best<0 || h.hud[i+5]>h.hud[best+5])) best=i;
      return best<0 ? null : [...h.hud.slice(best+2,best+5)];
    };
  });
  if (shot.vr) {
    await page.click('.hero [data-action="vr"]');
    await page.click('[data-action="launch-vr"]');
    await page.waitForFunction(()=>h.x.input[3]===1);
    await page.waitForTimeout(300);
    await page.evaluate(([go,value])=>{ h.action('pause'); h.action(go,value); },[shot.go,shot.value]);
  } else {
    // Go through the page's own buttons, which load the scenery first.
    await page.evaluate(bird=>(bird<0 ? document.querySelector('.hero [data-action="play"]')
      : document.querySelectorAll('.trophies button')[bird]).click(),shot.go==='practice' ? Math.floor(shot.value/36) : -1);
    await page.waitForFunction(()=>h.phase>=1);
  }
  await page.waitForTimeout(500);
  await page.evaluate(({play,vr,gun})=>{
    takeover();
    const mix=(a,b,k)=>a.map((n,i)=>n+(b[i]-n)*k), dist=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
    const soft=x=>{ x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x); };
    let aim=[0,2.3,-9], view=[0,0], cool=0, cursor=[960,430], hold=false;
    const up=()=>1.6-headset.position.y;
    const gaze=()=>{ const a=view[0]/2,b=view[1]/2;
      headset.quaternion.set(Math.sin(b)*Math.cos(a),Math.cos(b)*Math.sin(a),-Math.sin(b)*Math.sin(a),Math.cos(b)*Math.cos(a)); };
    const point=(p,roll=0)=>{ const o=R.position, dx=p[0]-o.x, dy=p[1]-o.y-up(), dz=p[2]-o.z, l=Math.hypot(dx,dy,dz);
      const w=l-dz, k=1/Math.hypot(dy,dx,w); R.quaternion.set(dy*k,-dx*k,0,w*k); };
    const put=p=>L.position.set(p[0],p[1]-up(),p[2]);
    const squeeze=(o,key,on)=>o.updateButtonValue(key,on?1:0);
    window.pilot={
      vrhunt(t) {
        const bird=pick(.75);
        aim=mix(aim,bird ?? [aim[0]*.98,2.4,-9],bird ? .30 : .05);
        point(aim);
        view=mix(view,[-Math.atan2(aim[0],-aim[2])*.55,-.03],.06); gaze();
        cool--;
        squeeze(R,'trigger',cool>12);
        if (bird && cool<=0 && h.phase===2 && dist(aim,bird)<.42) cool=16;
        put([-.30+.01*Math.sin(t*1.3),1.22,-.32]);
      },
      load(t) {
        const tray=[...h.extra.slice(26,29)], breech=[...h.extra.slice(29,32)], g=this;
        g.rest??=[-.30,1.18,-.30];
        g.at??=g.rest;
        const fire=t<1.5 || t>5.6;
        const bird=pick(.6);
        if (fire) {
          aim=mix(aim,bird ?? aim,.34); point(aim); cool--;
          squeeze(R,'trigger',cool>9);
          if (bird && cool<=0 && dist(aim,bird)<.5 && !h.extra[1]) cool=14;
          // Two quick shots empty the gun, whatever is in the way.
          if (t>1.0 && t<1.5 && cool<=0 && h.hud[12]>0) cool=12;
          view=mix(view,[-Math.atan2(aim[0],-aim[2])*.4,t<1.5 ? -.12 : -.04],.09);
        } else {
          squeeze(R,'trigger',false);
          const flick=soft((t-4.35)/.16)*(1-soft((t-4.72)/.5));
          aim=mix(aim,[-.4,1.9+7*flick,-7],flick>.02 ? .75 : .15);
          point(aim);
          view=mix(view,[.10,-.50],.09);
          if (t>4.9) view=mix(view,[0,-.08],.13);
        }
        const over=[tray[0],tray[1]+.06,tray[2]];
        const goal=t<1.7 ? g.rest : t<2.45 ? over : t<2.75 ? [over[0]+.04,over[1]+.14,over[2]] : t<4.1 ? breech : t<4.9 ? g.rest
          : [R.position.x-.02,R.position.y+up()-.04,R.position.z-.33];
        g.at=mix(g.at,goal,.19); put(g.at);
        squeeze(L,'squeeze',(t>2.35 && t<4.0 && (h.extra[14] || t<2.6)) || t>5.35);
        gaze();
      },
      hunt(t) { this.mouse(.62,.32,20,7); },
      boss(t) { this.mouse(t<1.3 ? 99 : .95,.26,30,11); },
      mouse(age,ease,near,rest) {
        const bird=pick(age), auto=gun===4;
        const xy=bird && project(h.x.input,...bird);
        const goal=xy ? [(1+xy[0])*960,(1-xy[1])*540] : [cursor[0]*.99+960*.01,cursor[1]*.98+430*.02];
        cursor=mix(cursor,goal,xy ? ease : .08);
        const send=(type,init={})=>document.querySelector('#world').dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,
          pointerId:1,pointerType:'mouse',button:-1,clientX:cursor[0],clientY:cursor[1],...init}));
        send('pointermove');
        cool--;
        if (xy && h.phase===2 && cool<=0 && dist(cursor,goal)<near) {
          cool=auto ? 4 : rest;
          for (const type of ['keydown','keyup'])
            document.querySelector('#world').dispatchEvent(new KeyboardEvent(type,{code:'Space',key:' ',bubbles:true,cancelable:true}));
        }
      },
    };
    window.advance=(play,t,ms)=>{ pilot[play](t); step(ms); if (vr) step(0); };
  },{play:shot.play,vr:!!shot.vr,gun:shot.gun});
  await page.evaluate(skip=>{ h.action('skip'); for (let i=0;i<skip*60;i++) step(1000/60); cues.length=0; },shot.skip);
  const folder=work+'/'+shot.name;
  rmSync(folder,{recursive:true,force:true});
  mkdirSync(folder);
  const frames=Math.round(shot.time*FPS);
  for (let i=0;i<frames;i++) {
    await page.evaluate(([play,i,fps])=>{ frame=i; advance(play,i/fps,1000/fps); },[shot.play,i,FPS]);
    await page.screenshot({path:folder+'/'+String(i).padStart(4,'0')+'.jpg',type:'jpeg',quality:93});
  }
  writeFileSync(work+'/'+shot.name+'.json',JSON.stringify({frames,cues:await page.evaluate(()=>cues)}));
  console.log(shot.name,frames,'frames, ducks and phase',await page.evaluate(()=>[h.hud[8],h.phase].join(' ')));
  await context.close();
}

// A few pages at a time keeps the machine responsive.
const queue=[...shots];
await Promise.all(Array.from({length:4},async()=>{ while (queue.length) await film(queue.shift()); }));

// Captions and end card, drawn with the site's own type.
const captions={load:'Load every gun by hand',vee:'108 hunts. 18 wild grounds.',coral:'12 weapons. No two kick alike.',cinder:'Three legendary birds',dock:'Take aim'};
const card=await browser.newPage({viewport:{width:1920,height:1080}});
await card.goto(url);
const draw=(name,html,background='transparent')=>card.setContent(`<base href="${url}"><link rel="stylesheet" href="style.css"><style>html{background:${background}!important}</style>
  <body style="margin:0;background:${background};width:1920px;height:1080px;overflow:hidden;color:#fff0d2">${html}`,{waitUntil:'networkidle'})
  .then(()=>card.evaluate(()=>document.fonts.ready)).then(()=>card.screenshot({path:work+'/'+name+'.png',omitBackground:true}));
for (const [name,text] of Object.entries(captions)) await draw('cap-'+name,
  `<div style="position:absolute;left:0;right:0;${name==='dock' || name==='load' ? 'top:96px' : 'bottom:56px'};text-align:center"><span style="font:italic 800 78px/1 var(--caps);text-transform:uppercase;background:#0b1b16e8;border-bottom:6px solid #ff4a1c;padding:18px 42px 20px">${text}</span></div>`);
await draw('end',`<img src="assets/art/cover.webp" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
  <img src="assets/art/title.webp" style="position:absolute;left:130px;top:130px;width:640px">
  <div style="position:absolute;left:140px;top:790px;font:800 58px/1.15 var(--caps);text-transform:uppercase">Play free in your browser<br>or on Quest 3</div>
  <div style="position:absolute;left:140px;top:945px;font:700 36px/1 var(--caps);color:#ffc357">nearbycoder.github.io/blood-hunt</div>`,'#0b1b16');
await browser.close();
server.close();

// Cut on the frame, then lay the game's own sound cues over its score.
const cut=['dock','load','vee','maple','aurora','coral','storm','cinder','sun','moon'];
const names=/const effects = \[([^\]]+)/.exec(readFileSync('docs/js/sound.js','utf8'))[1].match(/[a-z0-9-]+/g);
const sound=name=>'docs/assets/sound/'+name+'.mp3';
const args=[], video=[], audio=[];
let input=0, at=0;
for (const name of cut) {
  const {frames,cues}=JSON.parse(readFileSync(work+'/'+name+'.json','utf8'));
  args.push('-framerate',String(FPS),'-i',work+'/'+name+'/%04d.jpg');
  const shot=input++;
  if (captions[name]) {
    args.push('-loop','1','-framerate',String(FPS),'-t',String(frames/FPS),'-i',work+'/cap-'+name+'.png');
    const words=input++;
    video.push(`[${words}]format=rgba,fade=in:st=0.25:d=0.2:alpha=1,fade=out:st=2.35:d=0.25:alpha=1[w${words}]`,
      `[${shot}][w${words}]overlay=shortest=1,scale=out_range=tv,setsar=1,format=yuv420p[v${name}]`);
  } else video.push(`[${shot}]scale=out_range=tv,setsar=1,format=yuv420p[v${name}]`);
  for (const [frame,id,volume=.45,rate=1,pan=0] of cues) audio.push({file:names[id-64],time:at+frame/FPS,volume,rate,pan});
  at+=frames/FPS;
}
args.push('-loop','1','-framerate',String(FPS),'-t','3.4','-i',work+'/end.png');
video.push(`[${input++}]scale=out_range=tv,setsar=1,format=yuv420p,fade=in:st=0:d=0.25[vend]`);
const total=at+3.4;
video.push(cut.concat('end').map(n=>`[v${n}]`).join('')+`concat=n=${cut.length+1}:v=1,fade=in:st=0:d=0.3,fade=out:st=${total-.5}:d=0.5[video]`);
args.push('-stream_loop','-1','-i',sound('legends'));
const score=input++;
args.push('-stream_loop','-1','-i',sound('marsh'));
const marsh=input++;
const mix=[`[${score}]atrim=0:${total},volume=.42[score]`,`[${marsh}]atrim=0:${total},volume=.22[marsh]`];
audio.filter(c=>c.file).forEach((c,i)=>{
  args.push('-i',sound(c.file));
  const l=Math.min(1,1-c.pan).toFixed(2), r=Math.min(1,1+c.pan).toFixed(2);
  mix.push(`[${input++}]aresample=48000,asetrate=${Math.round(48000*c.rate)},aresample=48000,aformat=channel_layouts=stereo,pan=stereo|c0=${l}*c0|c1=${r}*c1,volume=${c.volume.toFixed(3)},adelay=${Math.round(c.time*1000)}:all=1[c${i}]`);
});
const layers=audio.filter(c=>c.file).map((_,i)=>`[c${i}]`);
mix.push(`[score][marsh]${layers.join('')}amix=inputs=${layers.length+2}:normalize=0,alimiter=limit=0.9,atrim=0:${total},afade=out:st=${total-1.2}:d=1.2[audio]`);
writeFileSync(work+'/mix.txt',[...video,...mix].join(';\n'));
execFileSync('ffmpeg',['-loglevel','error','-y',...args,'-/filter_complex',work+'/mix.txt','-map','[video]','-map','[audio]',
  '-c:v','libx264','-preset','slow','-crf','28','-maxrate','4M','-bufsize','8M','-color_range','tv','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart','docs/assets/trailer.mp4'],{stdio:'inherit'});
console.log('docs/assets/trailer.mp4',total.toFixed(1),'seconds,',audio.length,'sound cues');
