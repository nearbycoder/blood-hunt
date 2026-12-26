import { Experience } from '../host/core.js';
import * as abi from '../host/abi.js';

export const LEGACY_SAVE = 'blood-hunt/v1';
export const SAVE = 'blood-hunt/v2';
export const ZONES = ['ember', 'frost', 'canyon', 'bayou', 'aurora', 'ash',
  'basin', 'coral', 'maple', 'tempest', 'jade', 'dunes', 'lantern', 'rail', 'cavern', 'harbor', 'starfall', 'bloodmoon'];
export const ACT = Object.freeze({ start: 1, pause: 2, resume: 3, home: 4, reload: 5, equip: 6,
  upgrade: 7, moving: 8, assist: 9, audio: 10, lefty: 11, center: 12, skip: 13, music: 14, steady: 15, practice: 16, scenery: 17, style: 18, handload: 19, table: 20,
  guide: 21, effects: 22 });
export const guideEnabled = save => !(save[15] & 4);
export const effectsEnabled = save => !(save[15] & 32768);
export const PHASE = Object.freeze({ home: 0, ready: 1, play: 2, pause: 3, results: 4, wrap: 5 });
export const ENDLESS = ZONES.length * 6;
export const RANGE = ENDLESS + 1;
export const SCHOOL = RANGE + 1;
const decoder = new TextDecoder();
const WORDS = 280;
const RECORDS_AT = 64;
const STARS_AT = RECORDS_AT + ENDLESS;

// Host arrays are views into the module. The scratch buffer is reused by the
// renderer, so copy the small HUD snapshot once, after mesh synchronization.
export class Hunt {
  static async load(source = fetch(new URL('../hunt.wasm', import.meta.url))) {
    return new Hunt(await Experience.load(source));
  }
  constructor(x) {
    this.x = x;
    this.hud = new Float32Array(160);
    this.extra = new Float32Array(36);
    this.save = new Uint32Array(WORDS);
    this.zones = Array.from({ length: ZONES.length }, (_, i) => this.label(0,i));
    this.rules = Array.from({ length: 16 }, (_, i) => this.label(1,i));
    const stage = i => {
      const name = this.label(2, i);
      const [rule, goal, flock, seconds] = this.info(2, i);
      return { name, rule, goal, flock, seconds, objective: this.label(6,i),
        instruction: this.label(7,rule), unit: this.label(8,rule), note: this.label(12,i) };
    };
    this.stages = Array.from({ length: RANGE + 1 }, (_, i) => stage(i));
    this.school = stage(SCHOOL);
    this.guns = Array.from({ length: 12 }, (_, i) => this.label(3, i));
    this.looks = Array.from({ length: 6 }, (_, i) => ({ name: this.label(9,i), goal: this.label(10,i) }));
    this.mods = Array.from({ length: 4 }, (_, i) => this.label(4, i));
    this.legends = Array.from({ length: 3 }, (_, i) => {
      const [armour, bounty] = this.info(11,i);
      return { name: this.label(11,i), armour, bounty, zone: i*6+5 };
    });
    this.messages = Array.from({ length: 26 }, (_, i) => this.label(5,i));
    this.revision = -1;
    this.read();
  }
  label(group, i) {
    const {e,at} = this.x;
    const n = e.bxr_label(group,i,at.scratch,256);
    return decoder.decode(new Uint8Array(e.memory.buffer,at.scratch,n));
  }
  /** 0 the full dare, 1 the next thing worth playing for, 2 the live dare. */
  words(which) {
    const {e,h,at} = this.x;
    const n = e.bxr_words(h,which,at.scratch,256);
    return decoder.decode(new Uint8Array(e.memory.buffer,at.scratch,n));
  }
  info(group,i) {
    const {e,h,at} = this.x;
    e.bxr_info(h,group,i,at.scratch,16);
    return new Float32Array(e.memory.buffer,at.scratch,16).slice();
  }
  action(name, value = 0) {
    const { e,h } = this.x;
    if (!ACT[name]) throw new Error('Unknown action ' + name);
    const ok = Boolean(e.bxr_action(h,ACT[name],Number(value)));
    this.read();
    return ok;
  }
  restore(data) {
    if (this.phase !== PHASE.home || !Array.isArray(data)) return false;
    const legacy = data[0] === 1 && data.length === 120;
    if (!legacy && (data[0] !== 2 || data.length !== WORDS)) return false;
    if (!data.every(n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff)) return false;
    const {e,h,at} = this.x;
    new Uint32Array(e.memory.buffer,at.scratch,WORDS).set(data);
    e.bxr_load(h,at.scratch,data.length);
    this.read();
    return true;
  }
  read() {
    const {e,h,at} = this.x;
    e.bxr_hud(h,at.scratch,this.hud.length);
    if (this.buffer !== e.memory.buffer) {
      this.buffer = e.memory.buffer;
      this.status = new Float32Array(this.buffer,at.scratch,this.hud.length);
      this.profile = new Uint32Array(this.buffer,at.scratch,WORDS);
    }
    this.hud.set(this.status);
    e.bxr_more(h,at.scratch,this.extra.length);
    this.extra.set(this.status.subarray(0,this.extra.length));
    if (this.hud[27] === this.revision) return;
    this.revision = this.hud[27];
    e.bxr_save(h,at.scratch,WORDS);
    this.save.set(this.profile);
    this.onsave?.(this.save);
  }
  best(id) { return this.save[RECORDS_AT + id]; }
  stars(id) { return this.save[STARS_AT + id]; }
  get phase() { return this.hud[0]; }
  get next() { return Math.min(ENDLESS - 1,this.hud[31]); }
  get current() { return this.stages[this.hud[1]] ?? this.school; }
}

// Calibrated eye pose and asymmetric device-independent projection. The cursor
// is in clip coordinates, so a screen point and its Blood ray agree at any depth.
export function flatView(input, aspect) {
  const pitch = 0.116;
  const c = Math.cos(pitch), s = Math.sin(pitch);
  const f = 1 / (aspect < 0.85 ? 0.59 : 0.49);
  const v = abi.IN_VIEWS;
  input.fill(0);
  input[abi.IN_VIEW_COUNT] = 1;
  input[abi.IN_HEAD+1] = 1.6;
  input[abi.IN_HEAD+3] = Math.sin(pitch/2);
  input[abi.IN_HEAD+6] = Math.cos(pitch/2);
  input[v] = 1;
  input[v+5] = c; input[v+6] = -s;
  input[v+9] = s; input[v+10] = c;
  input[v+13] = -1.6*c; input[v+14] = 1.6*s; input[v+15] = 1;
  input[v+16] = f/aspect;
  input[v+21] = f;
  input[v+26] = -1.0006;
  input[v+27] = -1;
  input[v+30] = -0.060018;
}

export function project(input,x,y,z) {
  const v=abi.IN_VIEWS;
  const d=-(input[v+2]*x+input[v+6]*y+input[v+10]*z+input[v+14]);
  return [
    (input[v]*x+input[v+4]*y+input[v+8]*z+input[v+12])*input[v+16]/d,
    (input[v+1]*x+input[v+5]*y+input[v+9]*z+input[v+13])*input[v+21]/d,
  ];
}
