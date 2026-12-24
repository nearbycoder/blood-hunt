import { PHASE } from './game.js';

const effects = ['blast', 'rack', 'duck', 'hit', 'splash', 'victory', 'defeat', 'upgrade', 'whoosh'];
const loops = ['marsh', 'trail'];

// All sound is recorded material. Blood emits a cue, volume, playback rate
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
      this.output.connect(this.context.destination);
      for (const name of [...effects, ...loops]) this.load(name);
    }
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  async load(name) {
    try {
      const response = await fetch(new URL('../assets/sound/' + name + '.mp3', import.meta.url));
      if (!response.ok) throw new Error(response.statusText);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      this.buffers.set(name, buffer);
      if (loops.includes(name)) {
        const node = this.source(buffer, 0, 1, 0, true);
        this.beds.set(name, node);
        this.mix();
      }
    } catch (error) { console.warn('Audio unavailable', name, error); }
  }

  source(buffer, volume, rate, pan, loop = false) {
    const ctx = this.context;
    const channel = ctx.createGain();
    channel.gain.value = volume;
    channel.connect(this.output);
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
    return channel;
  }

  play(id, volume = .45, rate = 1, pan = 0) {
    if (!this.context || this.muted || this.hidden) return;
    const buffer = this.buffers.get(effects[id-64]);
    if (buffer) this.source(buffer, volume, rate, pan);
  }

  update(h, hidden = false) {
    this.muted = !h.save[6];
    this.music = !!h.save[7];
    this.active = h.phase !== PHASE.home;
    this.soft = h.phase === PHASE.pause || h.phase === PHASE.results;
    this.focus = h.hud[20] === 1;
    this.hidden = hidden;
    this.mix();
  }

  mix() {
    if (!this.output) return;
    const audible = this.active && !this.muted && !this.hidden;
    const master = this.muted || this.hidden ? 0 : .87;
    const marsh = !audible ? 0 : this.soft ? .09 : .24;
    const trail = !audible || !this.music ? 0 : this.soft ? .065 : this.focus ? .08 : .18;
    if (master !== this.lastMaster) this.output.gain.setTargetAtTime(master, this.context.currentTime, .025);
    this.lastMaster = master;
    for (const [name, node] of this.beds) {
      const value = name === 'marsh' ? marsh : trail;
      if (value !== node.target) node.gain.setTargetAtTime(value, this.context.currentTime, .18);
      node.target = value;
    }
  }
}
