import { IN_DESKTOP } from '../host/abi.js';
import { PHASE } from './game.js';

const clamp = n => Math.max(-1, Math.min(1, n));
const keys = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyD','KeyR','Space','ShiftLeft','ShiftRight','KeyP','Escape'];

// Store a tap separately from a held trigger. A quick mouse click or touch
// can begin and end between two frames, especially on a busy phone.
export class Controls {
  x = 0;
  y = 0;
  keys = new Set();
  touch = matchMedia('(pointer:coarse)').matches;

  constructor(canvas, h, togglePause) {
    this.canvas = canvas;
    this.reset();
    const point = e => {
      const rect = canvas.getBoundingClientRect();
      this.x = clamp(2 * (e.clientX - rect.left) / rect.width - 1);
      this.y = clamp(1 - 2 * (e.clientY - rect.top) / rect.height);
      this.touch = e.pointerType === 'touch';
    };
    canvas.addEventListener('pointerdown', e => {
      // The first finger may belong to a dock control. Track the first
      // pointer on the canvas independently of the browser's primary finger.
      if (e.pointerType === 'touch' && this.held && this.pointer !== e.pointerId) return;
      e.preventDefault();
      canvas.focus({preventScroll: true});
      canvas.setPointerCapture(e.pointerId);
      point(e);
      if (e.button === 0) {
        this.pulse = true;
        this.held = true;
        this.pointer = e.pointerId;
      } else if (e.button === 2) this.secondary = true;
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' ? e.pointerId === this.pointer : e.isPrimary) point(e);
      if (e.pointerType === 'mouse') {
        // Chorded mouse buttons report the additional press as pointermove.
        if (e.button === 0 && (e.buttons & 1) && !this.held) {
          this.pulse = this.held = true;
          this.pointer = e.pointerId;
        }
        if (!(e.buttons & 1)) this.held = false;
        this.secondary = !!(e.buttons & 2);
      }
    });
    const release = e => {
      if (e.pointerId === this.pointer) { this.held = false; this.pointer = -1; }
      if (e.pointerType === 'mouse') this.secondary = false;
    };
    for (const event of ['pointercancel','pointerup','lostpointercapture']) canvas.addEventListener(event, release);
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    addEventListener('keydown', e => {
      if (!this.enabled || e.altKey || e.ctrlKey || e.metaKey || !keys.includes(e.code) || document.querySelector('dialog[open]')) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (!e.repeat) togglePause();
        return;
      }
      if (h.phase !== PHASE.play && h.phase !== PHASE.ready) return;
      if (e.code === 'Space' && e.target.closest('button')) return;
      e.preventDefault();
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'Space') this.pulse = true;
      if (e.code === 'KeyR') h.action('reload');
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
  }

  reset() {
    this.keys.clear();
    this.held = this.pulse = this.secondary = this.toggle = false;
    this.pointer = -1;
    this.move = 0;
  }

  write(input, dt) {
    const has = code => Number(this.keys.has(code));
    const dx = has('ArrowRight') - has('ArrowLeft');
    const dy = has('ArrowUp') - has('ArrowDown');
    if (dx || dy) {
      this.touch = false;
      const k = dt * (has('ShiftLeft') || has('ShiftRight') ? .81 : 1.75);
      this.x = clamp(this.x + k * dx * this.canvas.height / this.canvas.width);
      this.y = clamp(this.y + k * dy);
    }
    const slow = this.secondary || this.toggle || has('ShiftLeft') || has('ShiftRight');
    const hold = this.held || has('Space');
    input[IN_DESKTOP] = this.x;
    input[IN_DESKTOP+1] = this.y;
    input[IN_DESKTOP+2] = (hold ? 1 : 0) | (slow ? 2 : 0) | (this.pulse ? 4 : 0);
    input[IN_DESKTOP+4] = this.move || has('KeyD') - has('KeyA');
    this.pulse = false;
  }
}
