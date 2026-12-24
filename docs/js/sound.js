import { PHASE } from './game.js';

const effects = ['blast', 'rack', 'duck', 'hit', 'splash', 'victory', 'defeat', 'upgrade', 'whoosh',
  'squirt', 'ray', 'gust', 'pulse', 'charge',
  'break-open', 'shell-in', 'break-shut', 'pump', 'clip-out', 'clip-in', 'bolt', 'lever', 'latch', 'fill', 'ding', 'fumble',
  'yip', 'whine', 'purr', 'roar', 'chime', 'snap', 'wings', 'coins',
  'gun-0', 'gun-1', 'gun-2', 'gun-3', 'gun-4', 'gun-5', 'gun-6', 'gun-7'];
// Loud enough to carry across the water.
const loud = new Set(['blast','roar','ray','gust','pulse',...effects.filter(name => name.startsWith('gun-'))]);
const tracks = ['trail', 'frontier', 'legends'];

// Recordings, plus the foley built by tools/foley.py. Blood emits a cue, volume, playback rate
// and either a world position or a listener-relative sound.
export class Sound {
  buffers = new Map();
  beds = new Map();
  active = false;
  muted = false;
  hidden = false;

  unlock() {
    if (!window.AudioContext) return;
    if (!this.context) {
      try {
        this.context = new AudioContext({ latencyHint: 'interactive' });
      } catch { return; }
      this.output = this.context.createGain();
      // Eight guns, a flock and a legend can land in one frame. Hold the peak.
      const guard = this.context.createDynamicsCompressor();
      guard.threshold.value = -9;
      guard.knee.value = 8;
      guard.ratio.value = 9;
      guard.attack.value = .002;
      guard.release.value = .16;
      this.output.connect(guard).connect(this.context.destination);
      // Shots roll back off the far shore: two dull taps, one from each side,
      // feeding a longer tail where the walls are close.
      this.echo = this.context.createGain();
      this.echo.gain.value = .34;
      this.tail = this.context.createGain();
      this.tail.gain.value = .22;
      for (const [time,pan] of [[.27,-.6],[.43,.65]]) {
        const delay = this.context.createDelay(1);
        delay.delayTime.value = time;
        const air = this.context.createBiquadFilter();
        air.type = 'lowpass';
        air.frequency.value = 1500;
        this.echo.connect(delay).connect(air);
        air.connect(this.tail);
        this.tail.connect(delay);
        if (this.context.createStereoPanner) {
          const side = this.context.createStereoPanner();
          side.pan.value = pan;
          air.connect(side).connect(this.output);
        } else air.connect(this.output);
      }
      // The score opens up as a streak climbs and goes under water in Focus.
      this.tone = this.context.createBiquadFilter();
      this.tone.type = 'lowpass';
      this.tone.frequency.value = 5200;
      this.tone.connect(this.output);
    }
    this.loadEffects();
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  // The gesture that enters VR can be the only chance to unlock Web Audio.
  // Delay the actual downloads until sound is enabled, including in-world.
  loadEffects() {
    if (this.started || this.muted || this.hidden || !this.context) return;
    this.started = true;
    for (const name of [...effects, 'marsh']) this.load(name);
  }

  async load(name, request) {
    try {
      const response = await fetch(new URL('../assets/sound/' + name + '.mp3', import.meta.url), {signal:request?.signal});
      if (!response.ok) throw new Error(response.statusText);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      if (request?.signal.aborted) return;
      if (!request && name !== 'marsh') {
        this.buffers.set(name, buffer);
        return;
      }
      // Keep the marsh underneath the current act. Crossfade and release
      // the old decoded track when the next one is ready.
      if (request) {
        const previous = this.beds.get('score');
        const now = this.context.currentTime;
        previous?.gain.setTargetAtTime(0, now, .13);
        previous?.stop(now + .75);
      }
      this.beds.set(request ? 'score' : 'marsh', this.source(buffer, 0, 1, 0, true));
      this.mix();
    } catch (error) {
      if (!request?.signal.aborted) console.warn('Audio unavailable', name, error);
    }
  }

  source(buffer, volume, rate, pan, loop = false, echo = false) {
    const ctx = this.context;
    const channel = ctx.createGain();
    channel.gain.value = volume;
    channel.connect(loop && this.tone ? this.tone : this.output);
    if (echo && this.echo) channel.connect(this.echo);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.loop = loop;
    if (pan && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.min(1, Math.max(-1, pan));
      source.connect(panner).connect(channel);
    } else source.connect(channel);
    source.onended = () => channel.disconnect();
    source.start();
    return { gain: channel.gain, stop: time => source.stop(time) };
  }

  play(id, volume = .45, rate = 1, pan = 0) {
    if (!this.context || this.muted || this.hidden) return;
    const name = effects[id-64];
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    this.source(buffer, volume, rate, pan, false, loud.has(name));
    // Let a legend's cry and the last bell stand clear of the score.
    const score = this.beds.get('score');
    if (score && (name === 'roar' || name === 'chime')) {
      const now = this.context.currentTime;
      score.gain.setTargetAtTime(.04, now, .05);
      score.gain.setTargetAtTime(score.target ?? .18, now + .9, .5);
    }
  }

  update(h, hidden = false) {
    this.muted = !h.save[6];
    this.music = !!h.save[7];
    this.active = h.phase !== PHASE.home;
    this.soft = h.phase === PHASE.pause || h.phase === PHASE.results;
    this.focus = h.hud[20] === 1;
    this.streak = h.phase === PHASE.play ? h.hud[10] : 0;
    this.legend = h.phase === PHASE.play && h.hud[39] > 0;
    this.hidden = hidden;
    // Canyon, waterfall and cavern walls hold a shot for longer.
    if (this.tail) this.tail.gain.value = [2,10,14].includes(h.hud[2]) ? .27 : .12;
    if (!this.started) this.loadEffects();
    if (this.context && this.active && !this.muted && this.music && !hidden) {
      const track = tracks[Math.floor(h.hud[2] / 6)];
      if (this.track !== track) {
        this.track = track;
        this.request?.abort();
        this.request = new AbortController();
        this.load(track,this.request);
      }
    }
    this.mix();
  }

  mix() {
    if (!this.output) return;
    const audible = this.active && !this.muted && !this.hidden;
    const master = this.muted || this.hidden ? 0 : .87;
    const marsh = !audible ? 0 : this.soft ? .09 : .24;
    const trail = !audible || !this.music ? 0 : this.soft ? .065 : this.focus ? .08 : .18;
    // Tension: each catch lets in more of the brass and drums.
    const open = this.soft ? 2600 : this.focus ? 620 : this.legend ? 17000 : 4200 + 1150 * Math.min(11, this.streak ?? 0);
    if (open !== this.lastTone) this.tone.frequency.setTargetAtTime(open, this.context.currentTime, open < (this.lastTone ?? 0) ? .05 : .22);
    this.lastTone = open;
    if (master !== this.lastMaster) this.output.gain.setTargetAtTime(master, this.context.currentTime, .025);
    this.lastMaster = master;
    for (const [name, node] of this.beds) {
      const value = name === 'marsh' ? marsh : trail;
      if (value !== node.target) node.gain.setTargetAtTime(value, this.context.currentTime, .18);
      node.target = value;
    }
  }
}
