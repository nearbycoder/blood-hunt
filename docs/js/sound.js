import { IN_VIEWS } from '../host/abi.js';
import { PHASE, guideEnabled, effectsEnabled } from './game.js';

// Blood sends effects starting at 64, and the guide's lines starting at 120.
const effects = ['blast', 'rack', 'duck', 'hit', 'splash', 'victory', 'defeat', 'upgrade', 'whoosh',
  'squirt', 'ray', 'gust', 'pulse', 'charge',
  'break-open', 'shell-in', 'break-shut', 'pump', 'clip-out', 'clip-in', 'bolt', 'lever', 'latch', 'fill', 'ding', 'fumble',
  'yip', 'whine', 'purr', 'roar', 'chime', 'snap', 'wings', 'coins',
  'gun-0', 'gun-1', 'gun-2', 'gun-3', 'gun-4', 'gun-5', 'gun-6', 'gun-7',
  'shell-lift', 'reload-done', 'shell-seat', 'tube-seat', 'break-click', 'takeoff', 'flyby'];
const lines = ['aim', 'bar', 'ring', 'cinderwing', 'sun-king', 'moon-reaver', 'stars', 'win', 'retry'].map(s=>'guide-'+s);
const loud = new Set(['blast','roar','ray','gust','pulse',...effects.filter(name => name.startsWith('gun-'))]);
const flying = new Set(['duck','wings','takeoff','flyby']);
const tracks = ['trail', 'frontier', 'legends'];
const jetty = new Set([0,3,6,8,13]);
const atmospheres = ['marsh','lake-wind'];

function fade(node, value, now, time) {
  if (value === node.target) return;
  node.gain.setTargetAtTime(value, now, time);
  node.target = value;
}

// Use the listener's view, including head turns and optional dock movement.
function panAt(view, x, y, z) {
  const v = IN_VIEWS;
  const lateral = x * view[v] + y * view[v+4] + z * view[v+8] + view[v+12];
  return Math.min(.95, Math.max(-.95, lateral / 8));
}

export class Sound {
  buffers = new Map();
  beds = new Map();
  playing = new Set();
  heard = new Map();
  failed = new Set();
  active = false;
  muted = false;
  guide = true;
  effects = true;
  hidden = false;

  unlock() {
    if (!window.AudioContext) return;
    if (!this.context) {
      try {
        this.context = new AudioContext({ latencyHint: 'interactive' });
      } catch { return; }
      const ctx = this.context;
      this.output = ctx.createGain();
      // Eight guns, a flock and a legend can land in one frame. Hold the peak.
      const guard = ctx.createDynamicsCompressor();
      guard.threshold.value = -9;
      guard.knee.value = 8;
      guard.ratio.value = 9;
      guard.attack.value = .002;
      guard.release.value = .16;
      this.output.connect(guard).connect(ctx.destination);
      this.fx = ctx.createGain();
      this.fx.connect(this.output);
      this.shore();

      // Separate the temporary dip under a chime from the player's controls.
      // A scheduled return to full volume must never undo a mute.
      this.tone = ctx.createBiquadFilter();
      this.tone.type = 'lowpass';
      this.tone.frequency.value = 5200;
      this.dip = ctx.createGain();
      this.score = ctx.createGain();
      this.dip.connect(this.score).connect(this.tone).connect(this.output);
      ctx.onstatechange = () => { if (ctx.state !== 'running') this.stop(); };
      this.mix();
    }
    this.loadEnabled(this.phase === PHASE.home);
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  // Shots roll back off the far shore. Cut this path on pause so a quick
  // restart cannot carry the old shot across to a new lake.
  shore() {
    const ctx = this.context;
    this.echo = ctx.createGain();
    this.echo.gain.value = .34;
    this.tail = ctx.createGain();
    this.tail.gain.value = this.reverb ?? .12;
    this.wet = ctx.createGain();
    this.wet.connect(this.fx);
    for (const [time,pan] of [[.27,-.6],[.43,.65]]) {
      const delay = ctx.createDelay(1);
      delay.delayTime.value = time;
      const air = ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 1500;
      this.echo.connect(delay).connect(air);
      air.connect(this.tail);
      this.tail.connect(delay);
      if (ctx.createStereoPanner) {
        const side = ctx.createStereoPanner();
        side.pan.value = pan;
        air.connect(side).connect(this.wet);
      } else air.connect(this.wet);
    }
  }

  // The gesture that enters VR can be the only chance to unlock Web Audio.
  // Keep disabled groups off the network until enabled, including in-world.
  loadEnabled(retry = false) {
    if (!this.context || this.muted || this.hidden) return;
    // One retry on a fresh hunt or when enabling a channel. Never make a
    // failed fetch part of the animation loop or play a missed cue late.
    if (retry && this.failed.size) {
      for (const name of this.failed) {
        if (name === this.track) this.track = null;
        else if (lines.includes(name) ? this.guide : this.effects) this.load(name);
        else continue;
        this.failed.delete(name);
      }
    }
    if (this.guide && !this.hasGuide) {
      this.hasGuide = true;
      for (const name of lines) this.load(name);
    }
    if (this.effects && !this.hasEffects) {
      this.hasEffects = true;
      for (const name of [...effects,...atmospheres]) this.load(name);
    }
  }

  async load(name, request) {
    try {
      const response = await fetch(new URL('../assets/sound/' + name + '.mp3', import.meta.url), {signal:request?.signal});
      if (!response.ok) throw new Error(response.statusText);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      if (request?.signal.aborted) return;
      if (!request && !atmospheres.includes(name)) {
        this.buffers.set(name, buffer);
        return;
      }
      // Crossfade just one decoded score at a time. Keep both water beds.
      if (request) {
        const previous = this.beds.get('score');
        const now = this.context.currentTime;
        previous?.gain.setTargetAtTime(0, now, .13);
        previous?.stop(now + .75);
      }
      this.beds.set(request ? 'score' : name, this.source(buffer, 0, 1, null, true, request ? this.dip : this.tone));
      this.mix();
    } catch (error) {
      if (request?.signal.aborted) return;
      this.failed.add(name);
      console.warn('Audio unavailable', name, error);
    }
  }

  source(buffer, volume, rate, pan, loop = false, bus = this.fx, echo = false, delay = 0) {
    const ctx = this.context;
    const channel = ctx.createGain();
    channel.gain.value = volume;
    channel.connect(bus);
    if (echo) {
      this.echoed = true;
      channel.connect(this.echo);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.loop = loop;
    const node = { gain: channel.gain, stop: time => source.stop(time), slot: -1, age: 0 };
    if (pan != null && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      node.pan = panner.pan;
      node.pan.value = pan;
      source.connect(panner).connect(channel);
    } else source.connect(channel);
    source.onended = () => {
      channel.disconnect();
      this.playing.delete(node);
      if (this.speaker === node) {
        this.speaker = null;
        this.mix();
      }
    };
    if (!loop) this.playing.add(node);
    source.start(ctx.currentTime + delay);
    return node;
  }

  silence(node) {
    const now = this.context.currentTime;
    node.gain.setTargetAtTime(0, now, .006);
    node.stop(this.context.state === 'running' ? now + .03 : now);
    this.playing.delete(node);
    if (node === this.speaker) this.speaker = null;
  }

  stop(includeGuide = true) {
    if (!this.context) return;
    for (const node of this.playing) {
      if (includeGuide || node !== this.speaker) this.silence(node);
    }
    if (this.echoed) {
      this.wet.disconnect();
      this.tail.disconnect();
      this.echo.disconnect();
      this.shore();
      this.echoed = false;
    }
    const now = this.context.currentTime;
    this.dip.gain.cancelScheduledValues(now);
    this.dip.gain.setTargetAtTime(1, now, .04);
    this.mix();
  }

  speak(index, volume) {
    const name = lines[index], buffer = this.buffers.get(name);
    if (!this.guide || !buffer || !this.active) return;
    const now = this.context.currentTime;
    // Teach each action once per visit. Skip rapid retries of the same line,
    // never queue an instruction to play after the action has passed.
    if ((this.heard.get(name) ?? -1) > now) return;
    if (index < 3 && (this.legend || this.speaker && this.speaker.name !== 'guide-aim')) return;
    if (this.speaker) this.silence(this.speaker);
    const delay = index >= 3 ? .27 : .03;
    this.speaker = this.source(buffer, volume, 1, null, false, this.output, false, delay);
    this.speaker.name = name;
    this.heard.set(name, index < 3 ? Infinity : now + 12);
    this.mix();
  }

  // Only calls and wing beats follow the flock. A splash stays where it fell.
  event(h, id, volume, rate, x, y, z) {
    if (!Number.isFinite(x)) return this.play(id, volume, rate);
    const d = h.hud;
    let slot = -1;
    if (flying.has(effects[id-64])) {
      // A legend calls just before the flock moves. Locate the real bird
      // after that step, never a reflection crossing the same position.
      for (let i=40; i<160; i+=10) {
        if (d[i] !== 1) continue;
        if (this.legend ? d[i+1] >= 7 && d[i+1] <= 9 : d[i+2] === x && d[i+3] === y && d[i+4] === z) {
          slot = i;
          break;
        }
      }
    }
    this.play(id, volume, rate, panAt(h.x.input,x,y,z), slot);
  }

  play(id, volume = .45, rate = 1, pan = null, slot = -1) {
    if (this.context?.state !== 'running' || this.muted || this.hidden || this.paused) return;
    if (id >= 120) return this.speak(id-120, volume);
    const name = effects[id-64], buffer = this.buffers.get(name);
    if (!this.effects || !buffer) return;
    const now = this.context.currentTime;
    // A dare, streak and lesson step can call the fox on the same beat.
    if (name === 'yip' || name === 'ding') {
      if ((this.heard.get(name) ?? -1) > now) return;
      this.heard.set(name, now + .12);
    }
    // Rapid fire can start another shot every tenth of a second. Keep the
    // recent attacks and the shared lake echo, fade the buried tails.
    if (name.startsWith('gun-')) {
      let first, count = 0;
      for (const old of this.playing) {
        if (old.name !== name) continue;
        first ??= old;
        if (++count === 3) { this.silence(first); break; }
      }
    }
    if (name === 'yip' && this.playing.size >= 5) volume *= .65;
    const node = this.source(buffer, volume, rate, pan, false, this.fx, loud.has(name));
    node.name = name;
    node.slot = slot;
    if (name === 'roar' || name === 'chime') {
      this.dip.gain.cancelScheduledValues(now);
      this.dip.gain.setTargetAtTime(.24, now, .05);
      this.dip.gain.setTargetAtTime(1, now + .9, .5);
    }
  }

  update(h, hidden = false) {
    const {save,hud:d,phase} = h;
    const reset = phase !== this.phase && (phase === PHASE.home || phase === PHASE.ready || phase === PHASE.pause);
    const mute = (hidden && !this.hidden) || (!save[6] && !this.muted);
    const effects = effectsEnabled(save), guide = guideEnabled(save);
    const cutEffects = this.effects && !effects;
    // Entering from home already started downloads on the Play gesture.
    const retry = (this.active && reset && phase === PHASE.ready) || (save[6] && this.muted) ||
      (effects && !this.effects) || (guide && !this.guide) || (save[7] && !this.music);
    this.phase = phase;
    this.muted = !save[6];
    this.music = !!save[7];
    this.guide = guide;
    this.effects = effects;
    this.active = phase !== PHASE.home;
    this.paused = phase === PHASE.pause;
    this.soft = phase === PHASE.results;
    this.focus = d[20] === 1;
    this.streak = phase === PHASE.play ? d[10] : 0;
    this.legend = phase === PHASE.play && d[39] > 0;
    this.gusts = h.extra?.[10] === 1;
    this.hidden = hidden;
    if (!this.context) return;

    if (reset || mute) this.stop();
    else if (cutEffects) this.stop(false);
    if (this.speaker && !this.guide) this.silence(this.speaker);
    this.loadEnabled(retry);
    if (this.active && !this.muted && this.music && !hidden) {
      const track = jetty.has(d[2]) ? 'jetty' : tracks[Math.floor(d[2] / 6)];
      if (this.track !== track) {
        this.failed.delete(this.track);
        this.track = track;
        this.request?.abort();
        this.request = new AbortController();
        this.load(track,this.request);
      }
    }
    // Canyon, waterfall and cavern walls hold a shot for longer.
    const reverb = d[2]===2 || d[2]===10 || d[2]===14 ? .27 : .12;
    if (reverb !== this.reverb) this.tail.gain.value = this.reverb = reverb;
    for (const node of this.playing) {
      const i = node.slot;
      if (i < 0 || !node.pan) continue;
      if (d[i] !== 1 || d[i+5] < node.age) {
        this.silence(node);
        continue;
      }
      node.age = d[i+5];
      const pan = panAt(h.x.input,d[i+2],d[i+3],d[i+4]);
      node.pan.setTargetAtTime(pan, this.context.currentTime, .024);
    }
    this.mix();
  }

  mix() {
    if (!this.output) return;
    const now = this.context.currentTime;
    const quiet = this.muted || this.hidden || this.paused;
    const audible = this.active && !quiet;
    this.lastMaster = quiet ? 0 : .87;
    fade(this.output, this.lastMaster, now, .012);
    fade(this.fx, !this.effects ? 0 : this.speaker ? .32 : 1, now, this.speaker || !this.effects ? .014 : .13);
    fade(this.score, !this.music ? 0 : this.speaker ? .34 : 1, now, this.speaker || !this.music ? .02 : .18);
    // The score opens up as a streak climbs and goes under water in Focus.
    const open = this.soft ? 2600 : this.focus ? 620 : this.legend ? 17000 : 4200 + 1150 * Math.min(11, this.streak ?? 0);
    if (open !== this.lastTone) this.tone.frequency.setTargetAtTime(open, now, open < (this.lastTone ?? 0) ? .05 : .22);
    this.lastTone = open;
    const lake = !audible || !this.effects ? 0 : this.speaker ? .42 : 1;
    const marsh = lake * (this.soft ? .09 : .24);
    const wind = lake * (this.soft ? .035 : this.gusts ? .22 : .085);
    const music = !audible || !this.music ? 0 : this.soft ? .065 : this.focus ? .08 : .18;
    for (const [name, node] of this.beds) {
      const target = name === 'marsh' ? marsh : name === 'lake-wind' ? wind : music;
      fade(node, target, now, target === 0 ? .015 : this.speaker ? .035 : .18);
    }
  }
}
