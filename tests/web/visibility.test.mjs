import {test} from 'node:test';
import assert from 'node:assert/strict';
import {open} from './browser.mjs';

test('the flock stands out over sunlit water, mist and the blood moon', async t=>{
  const {page}=await open(t);
  for (const [id,frames,minimum] of [[36,95,70],[50,73,70],[107,70,45]]) {
    const result=await page.evaluate(async ([id,frames])=>{
      const {Hunt,flatView,ZONES}=await import('./js/game.js');
      const {createGLRenderer}=await import('./host/gl/renderer.js');
      const abi=await import('./host/abi.js');
      const h=await Hunt.load(), {x}=h, profile=[...h.save];
      profile.fill(3,172,280);
      h.restore(profile);
      const canvas=document.createElement('canvas');
      canvas.width=960;
      canvas.height=540;
      const renderer=await createGLRenderer(canvas), {gl}=renderer;
      const tick=(time,delta)=>{
        flatView(x.input,16/9);
        x.input[0]=time;
        x.input[1]=delta;
        x.frame();
      };
      tick(0,0);
      h.action('start',id);
      h.action('skip');
      for (let i=1;i<=frames;i++) tick(i*.05,.05);
      x.sync(renderer);
      renderer.prepare(x);
      await renderer.ready();
      const lake=ZONES[Math.floor(id/6)];
      const sky=await fetch('./assets/art/'+lake+'.webp');
      renderer.setTexture(2,await createImageBitmap(await sky.blob()));
      const read=()=>{
        renderer.begin(x);
        renderer.drawFlat(x);
        const pixels=new Uint8Array(canvas.width*canvas.height*4);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return pixels;
      };
      // Render the same instant twice. Only drop the flock from the second
      // draw list, so waves, weather, scenery and the fox cancel out.
      // Finish the initial texture upload and warm the pipeline before
      // comparing frames, including on the software renderer.
      read();
      await renderer.ready();
      const full=read();
      for (let i=0;i<x.out[abi.OUT_DRAWS];i++) {
        const draw=i*abi.DRAW_STRIDE;
        const mat=x.draws[draw+abi.DRAW_MATERIAL]*abi.MATERIAL_STRIDE;
        const shade=x.materials[mat+abi.MAT_SHADE];
        if ((shade===96 || shade===99) && x.materials[mat+abi.MAT_PARAMS+1]===1) {
          x.draws[draw+abi.DRAW_COUNT]=0;
        }
      }
      const background=read();
      let pixels=0, difference=0;
      for (let i=0;i<full.length;i+=4) {
        const r=full[i]-background[i], g=full[i+1]-background[i+1], b=full[i+2]-background[i+2];
        if (Math.max(Math.abs(r),Math.abs(g),Math.abs(b))<5) continue;
        pixels++;
        difference+=Math.abs(.2126*r+.7152*g+.0722*b);
      }
      return {lake,pixels,contrast:difference/pixels,error:gl.getError()};
    },[id,frames]);
    t.diagnostic(result.lake+' · '+result.pixels+' flock pixels, mean luma difference '+result.contrast.toFixed(1));
    assert.equal(result.error,0);
    assert.ok(result.pixels>6000 && result.pixels<90000,'a visible flock on a stable backdrop');
    assert.ok(result.contrast>minimum,result.lake+' silhouettes');
  }
});
