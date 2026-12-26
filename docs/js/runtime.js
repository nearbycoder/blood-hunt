import * as abi from '../host/abi.js';
import { createGLRenderer } from '../host/gl/renderer.js';
import { createXRInput } from '../host/xr/input.js';
import { createQuality } from '../host/xr/adapt.js';
import { openSession } from '../host/xr/session.js';
import { flatView, PHASE, ENDLESS, RANGE, ZONES } from './game.js';
import { Controls } from './controls.js';
import { Hud } from './hud.js';
import { Sound } from './sound.js';
import { $ } from './view.js';

export class Runtime {
  canvas = $('#world');
  screen = $('#theater');
  ground = -1;
  requested = -1;
  audio = new Sound();
  time = 0;
  last = 0;
  raf = 0;
  pending = false;
  canVR = false;

  constructor(h, home, failure) {
    this.h = h;
    this.home = home;
    this.failure = failure;
    this.controls = new Controls(this.canvas, h, () => this.togglePause());
    this.hud = new Hud(this.controls);
    this.flat = this.flat.bind(this);
    this.immersive = this.immersive.bind(this);
    const blur = () => {
      if (!this.xr && !this.pending && !this.screen.hidden) this.pause();
    };
    addEventListener('blur', () => {
      this.blurred = true;
      blur();
      this.syncAudio();
    });
    addEventListener('focus', () => {
      this.blurred = false;
      this.syncAudio();
    });
    // A phone can interrupt an unlocked context during a call. Retry on
    // the next gesture without ever opening a context on page load.
    const resume = () => {
      const ctx = this.audio.context;
      if (ctx && ctx.state !== 'running' && h.save[6]) this.audio.unlock();
    };
    addEventListener('pointerdown', resume);
    addEventListener('keydown', resume);
    addEventListener('resize', () => {
      if (!this.screen.hidden && !this.xr && !this.pending) this.redraw();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) blur();
      this.syncAudio();
    });
    this.canvas.addEventListener('webglcontextlost', () => {
      this.h.action('pause');
      this.syncAudio();
      if (this.xr) this.xr.end();
    });
    this.canvas.addEventListener('webglcontextrestored', () => this.redraw());
  }

  syncAudio() {
    this.audio.update(this.h, this.xr ? !this.xr.visible : document.hidden || !!this.blurred);
  }

  prepare() {
    return this.prepared ??= this.compile().catch(e => { this.prepared = null; throw e; });
  }

  async compile() {
    const { x } = this.h;
    const r = this.renderer = await createGLRenderer(this.canvas);
    if (!r) throw new Error('This game needs WebGL 2. Enable hardware acceleration or try a different browser.');
    flatView(x.input, 16 / 9);
    x.frame();
    x.sync(r);
    this.h.read();
    r.prepare(x);
    await r.ready();
  }

  zone(id) {
    // One shared GPU texture serves both sky and lake. Keep just its decoded
    // source for context restoration. A stale request must never replace it.
    if (this.requested === id) return this.loading;
    this.requested = id;
    this.download?.abort();
    if (this.ground === id) return this.loading = Promise.resolve();
    const download = this.download = new AbortController();
    const timeout = setTimeout(() => download.abort(), 20000);
    const load = async () => {
      const url = new URL('../assets/art/' + ZONES[id] + '.webp', import.meta.url);
      const response = await fetch(url, {signal:download.signal});
      if (!response.ok) throw new Error('Could not download this hunting ground. Please retry.');
      const bitmap = await createImageBitmap(await response.blob());
      if (this.download !== download || this.requested !== id) { bitmap.close(); return; }
      this.renderer.setTexture(2, bitmap);
      this.scenery?.close();
      this.scenery = bitmap;
      this.ground = id;
    };
    return this.loading = load().catch(error => {
      if (this.download !== download || this.requested !== id) return;
      this.requested = -1;
      throw download.signal.aborted ? new Error('The hunting ground took too long to load. Please retry.') : error;
    }).finally(() => clearTimeout(timeout));
  }

  async prepareVR() {
    await this.prepare();
    const {h} = this;
    await this.zone(h.phase === PHASE.home ? Math.floor(h.next / 6) : h.hud[2]);
  }

  show() {
    document.body.classList.add('playing');
    $('#site').inert = true;
    $('#trailer video').pause();
    this.screen.hidden = false;
    this.hud.leave();
    const panel = this.hud.overlay;
    panel.hidden = false;
    panel.classList.remove('intro');
    panel.innerHTML = '<div class="loading" role="status"><img src="assets/icon.svg" alt=""><h2>Loading the hunt</h2></div>';
  }

  exit() {
    cancelAnimationFrame(this.raf);
    this.hud.leave();
    this.last = this.raf = 0;
    if (this.h.phase !== PHASE.home) this.h.action('home');
    this.syncAudio();
    this.screen.hidden = true;
    $('#site').inert = false;
    document.body.classList.remove('playing');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.home();
  }

  async play(stage, gun, ground) {
    if (this.pending || this.xr) return;
    this.pending = true;
    cancelAnimationFrame(this.raf);
    this.raf = this.last = 0;
    this.show();
    this.audio.stop();
    this.audio.unlock();
    try {
      await this.prepare();
      if (stage === RANGE) {
        await this.zone(ground);
        if (!this.h.action('practice', ground * this.h.guns.length + gun)) throw new Error('Practice is unavailable during a hunt.');
      } else {
        await this.zone(Math.floor((stage >= ENDLESS ? this.h.next : stage) / 6));
        if (!this.h.action('start', stage)) throw new Error('Finish the previous level first.');
      }
      this.controls.x = this.controls.y = 0;
      this.pending = false;
      this.redraw();
    } catch (error) { this.fail(error); }
  }

  pause() {
    this.controls.reset();
    if (this.h.action('pause')) {
      this.syncAudio();
      this.redraw();
    }
  }

  togglePause() {
    if (this.xr || this.pending) return;
    if (this.h.phase === PHASE.pause) {
      this.h.action('resume');
      this.hud.last = -1;
      this.last = 0;
      this.redraw();
    } else this.pause();
  }

  redraw() {
    if (!this.raf && !this.screen.hidden && !this.pending && !this.xr) this.raf = requestAnimationFrame(this.flat);
  }

  tick(now) {
    const {h, renderer, audio, xr} = this;
    const {x} = h;
    const dt = this.last ? Math.max(0,Math.min(.1,(now - this.last) / 1000)) : 0;
    this.time += dt;
    this.last = now;
    x.input[abi.IN_TIME] = this.time;
    x.input[abi.IN_DT] = dt;
    if (!xr) this.controls.write(x.input, dt);
    x.frame();
    x.sync(renderer);
    h.read();
    // VR selections happen in Blood. Keep head tracking live, but hold the
    // countdown and shooting until the new lake is available.
    if (xr && h.phase !== PHASE.home && h.hud[2] !== this.requested) {
      const id = h.hud[2];
      h.action('scenery',1);
      this.zone(id).then(() => {
        if (this.xr === xr && this.ground === id) h.action('scenery',0);
      }).catch(error => {
        if (this.xr === xr) xr.end().then(() => this.fail(error));
      });
    }
    this.syncAudio();
    const ef = x.eventFloats;
    for (let i=0;i<x.out[abi.OUT_EVENTS];i++) {
      const at = i * abi.EVENT_STRIDE;
      const id = x.events[at+1];
      switch (x.events[at]) {
        case abi.EVENT_SOUND: audio.event(h,id,ef[at+2],ef[at+3],ef[at+4],ef[at+5],ef[at+6]); break;
        case abi.EVENT_HAPTIC: this.xrInput?.pulse(id,ef[at+2],ef[at+3]); break;
        case abi.EVENT_EXIT: xr?.end(); break;
      }
    }
    renderer.begin(x);
  }

  flat(now) {
    this.raf = 0;
    if (this.pending || this.screen.hidden || this.xr || !this.renderer) return;
    try {
      const {canvas, h} = this;
      const {clientWidth:w, clientHeight:y} = canvas;
      if (w === 0 || y === 0) return;
      const scale = Math.min(2, devicePixelRatio, 2560 / Math.max(w,y), Math.sqrt(3150000 / (w*y)));
      if (canvas.width !== Math.round(w*scale)) canvas.width = Math.round(w*scale);
      if (canvas.height !== Math.round(y*scale)) canvas.height = Math.round(y*scale);
      flatView(h.x.input, canvas.width / canvas.height);
      this.tick(now);
      this.renderer.drawFlat(h.x);
      this.hud.draw(h, this.canVR);
      if (h.phase === PHASE.ready || h.phase === PHASE.play || h.phase === PHASE.wrap) this.redraw();
    } catch (error) { this.fail(error); }
  }

  // The call to requestSession must stay on this button's activation stack.
  async enterVR() {
    if (this.xr || this.pending) return;
    this.pending = true;
    $('#trailer video').pause();
    const {x} = this.h;
    this.audio.stop();
    this.audio.unlock();
    cancelAnimationFrame(this.raf);
    this.raf = this.last = 0;
    try {
      const xr = await openSession({
        mode:'immersive-vr', renderer:this.renderer, wants:x.wants, targetHz:x.targetHz,
        onVisibility: visible => {
          this.last = 0;
          if (!visible) this.h.action('pause');
          this.audio.update(this.h,!visible);
        },
        onEnd: () => this.endVR(),
      });
      this.xr = xr;
      this.xrInput = createXRInput(xr.session, xr.space, xr);
      this.quality = createQuality(xr,this.renderer);
      this.show();
      this.hud.overlay.innerHTML = '<div class="loading"><h2>Playing in VR</h2><button class="btn ghost" data-action="exit-vr">Exit VR</button></div>';
      if (this.h.phase === PHASE.home) {
        this.h.action('start', this.h.next);
        this.h.action('pause');
      }
      this.h.action('center');
      this.pending = false;
      xr.session.requestAnimationFrame(this.immersive);
    } catch (error) {
      this.pending = false;
      if (this.xr) await this.xr.end();
      this.redraw();
      throw error;
    }
  }

  immersive(now, frame) {
    const {xr,h,quality} = this;
    if (!xr || xr.ended) return;
    try {
      const pose = frame.getViewerPose(xr.space);
      if (pose) {
        quality.reading = h.phase !== PHASE.play;
        quality.update(now, pose);
        this.xrInput.write(frame, pose, h.x.input);
        this.tick(now);
        this.renderer.drawXR(h.x, frame, pose);
      } else {
        this.last = 0;
        if (!this.audio.hidden) this.audio.update(h,true);
      }
      if (!xr.ended) xr.session.requestAnimationFrame(this.immersive);
    } catch (error) {
      xr.end().then(() => this.failure(error));
    }
  }

  endVR() {
    if (!this.xr) return;
    this.xr = this.xrInput = this.quality = null;
    this.audio.stop();
    this.h.action('scenery',0);
    this.last = 0;
    this.hud.last = -1;
    if (this.h.phase === PHASE.home) this.exit();
    else {
      this.h.action('pause');
      this.syncAudio();
      this.redraw();
    }
  }

  fail(error) {
    this.pending = false;
    this.exit();
    this.failure(error);
  }
}
