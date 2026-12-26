import { ENDLESS, RANGE, SCHOOL, PHASE, project } from './game.js';
import { $, $$, icon, tool, number, pad, intro, pausePanel, results } from './view.js';

const set = (node, value) => {
  const text = String(value);
  if (node.textContent !== text) node.textContent = text;
};

export class Hud {
  node = $('#hud');
  overlay = $('#overlay');
  last = -1;

  constructor(controls) {
    this.controls = controls;
    this.node.innerHTML = `
      <div id="shade"></div>
      <div class="topline">
        <div class="target">
          <div class="caption" id="stage"></div>
          <div class="target-digits">${icon('target')}<strong id="count">0</strong><small id="out-of"></small></div>
          <div class="sub-stat" id="remaining"></div>
          <div class="dare" hidden></div>
        </div>
        <div class="scoreboard"><span class="caption">Score</span><strong id="points">0</strong><div class="streak" hidden></div></div>
        <div class="game-tools">
          ${tool('sound','Mute sound','audio','audio-switch')}
          ${document.fullscreenEnabled ? tool('full','Toggle fullscreen','fullscreen','expand') : ''}
          ${tool('pause','Pause game (Esc)','pause','pause-btn')}
        </div>
      </div>
      <div class="bottomline">
        <button data-action="focus" class="focus-control" aria-pressed="false">
          <span class="caption">${icon('bolt')}Focus <kbd>Shift</kbd></span>
          <span class="gauge"><i></i></span>
        </button>
        <div class="move-controls" hidden>${tool('left','Move left','prev','framed')}${tool('right','Move right','next','framed')}</div>
        <button data-action="reload" class="magazine" aria-label="Reload">
          <span class="caption"><span id="gun-name"></span><kbd>R</kbd></span>
          <span class="ammo"><span class="shells"></span><strong id="ammo-count"></strong><small id="ammo-max"></small></span>
          <span class="reload-meter" hidden><i></i><em></em><b>Reloading</b></span>
        </button>
      </div>
      <div class="popups">${'<span hidden></span>'.repeat(12)}</div>
      <div class="reticle" aria-hidden="true"><i></i><b></b></div>
      <div class="legend-boss" hidden>
        <div class="legend-card" hidden><strong></strong><span></span></div>
        <div class="legend-name"></div>
        <span class="plates"></span>
      </div>
      <div class="callout" hidden></div>`;
    this.el = {};
    for (const id of ['stage','count','out-of','remaining','points','gun-name','ammo-count','ammo-max']) this.el[id] = $('#' + id);
    this.reticle = $('.reticle');
    this.popups = $$('.popups span');
    this.focus = $('.focus-control');
    this.bar = $('.gauge i');
    this.mag = $('.magazine');
    this.loader = $('.reload-meter');
    this.fill = $('i',this.loader);
    this.loadText = $('b',this.loader);
    this.dare = $('.dare');
    this.card = $('.legend-card');
    this.shells = $('.shells');
    this.streak = $('.streak');
    this.note = $('.callout');
    this.encounter = $('.legend-boss');
    this.armour = $('.plates');
    this.legendName = $('.legend-name');
    this.dock = $('.move-controls');
    for (const [i, button] of $$('button',this.dock).entries()) {
      button.addEventListener('pointerdown', e => {
        button.setPointerCapture(e.pointerId);
        controls.move = i === 0 ? -1 : 1;
      });
      button.addEventListener('lostpointercapture', () => { controls.move = 0; });
    }
  }

  leave() {
    this.overlay.hidden = true;
    this.node.hidden = true;
    this.overlay.innerHTML = '';
    this.last = -1;
    this.controls.enabled = false;
    this.controls.reset();
  }

  draw(h, vr) {
    const {hud: d, current: card, phase, x} = h;
    const {controls: c, el, node, overlay} = this;
    const ready = phase === PHASE.ready;
    if (this.last !== phase) {
      const paused = phase === PHASE.pause;
      const finished = phase === PHASE.results;
      const menu = paused || finished;
      c.enabled = !finished;
      node.hidden = menu;
      overlay.hidden = !menu && !ready;
      overlay.classList.toggle('intro',ready);
      overlay.innerHTML = ready ? intro(h, c.touch) : paused ? pausePanel(h, vr) : finished ? results(h) : '';
      if (menu) {
        c.reset();
        $('.primary',overlay)?.focus({preventScroll:true});
      } else if (this.last === PHASE.pause || this.last === -1) {
        c.canvas.focus({preventScroll:true});
      }
      this.last = phase;
    }
    if (node.hidden) return;
    if (ready) $('.start-line i',overlay).style.transform = `scaleX(${Math.max(0,d[3]/2.35)})`;
    node.classList.toggle('touch', c.touch);
    node.classList.toggle('steady', !!h.save[9]);
    node.classList.toggle('slow', !!d[20]);
    node.classList.toggle('empty', !!d[30]);
    this.dock.hidden = !(h.save[4] && c.touch);
    const endless = d[1] === ENDLESS;
    const trial = d[1] === RANGE;
    const lesson = d[1] === SCHOOL;
    const more = h.extra;
    set(el.stage, lesson ? 'First steps' : trial ? 'Practice' : endless ? 'Endless' : `Lv. ${pad(d[1]+1)} · ${card.unit}`);
    set(el.count, d[7]);
    node.classList.toggle('points-goal',card.rule === 9);
    set(el['out-of'], lesson ? '' : endless || trial ? ' Ducks' : `/ ${card.goal}`);
    set(el.remaining, lesson ? 'No rush' : more[35] ? `${more[35]} star${more[35]===1?'':'s'} safe` :
      endless ? `${d[6]} / 5 escaped` : card.seconds ? `${Math.ceil(d[4])}s left` : `${card.flock - d[5] + d[29]} remaining`);
    el.remaining.classList.toggle('critical', endless ? d[6] >= 4 : card.seconds ? d[4] <= 5 : false);
    set(el.points, number(d[9]));
    this.streak.hidden = lesson || (d[10] < 2 && !d[35]);
    this.streak.classList.toggle('shield',!!d[35]);
    if (!this.streak.hidden) set(this.streak, `${d[10]} ${d[35] ? '· Shield' : 'streak'} ×${more[32]}`);
    this.bar.style.transform = `scaleX(${d[19]})`;
    if (d[30]) c.toggle = false;
    const pressed = String(!!d[20]);
    if (this.focus.getAttribute('aria-pressed') !== pressed) this.focus.setAttribute('aria-pressed',pressed);

    set(el['gun-name'], h.guns[d[28]]);
    set(el['ammo-count'], d[12]);
    set(el['ammo-max'], `/ ${d[13]}`);
    if (this.shells.childElementCount !== d[13]) this.shells.innerHTML = '<i></i>'.repeat(d[13]);
    if (this.ammo !== d[12] || this.capacity !== d[13]) {
      this.ammo = d[12];
      this.capacity = d[13];
      for (let i=0; i<d[13]; i++) this.shells.children[i].classList.toggle('spent',i>=d[12]);
    }
    this.loader.hidden = !d[14];
    if (d[14]) {
      const done = 1 - d[14];
      const sweet = done >= more[22] && done <= more[23] && !more[21];
      this.fill.style.transform = `scaleX(${done})`;
      this.loader.classList.toggle('sweet', sweet);
      this.loader.classList.toggle('spent', !!more[21]);
      set(this.loadText, sweet ? 'Now!' : !more[21] && done < more[22] ? 'Watch the bar' : 'Reloading');
    }
    this.dare.hidden = !more[5] || d[39] > 0;
    if (!this.dare.hidden && (this.stage !== d[1] || this.bet !== more[5] || this.state !== more[6] || this.count !== more[7])) {
      this.stage = d[1];
      this.bet = more[5];
      this.state = more[6];
      this.count = more[7];
      set(this.dare, h.words(2));
      this.dare.classList.toggle('done', more[6] === 1);
      this.dare.classList.toggle('lost', more[6] === 2);
    }
    this.reticle.hidden = ready || (c.touch && !c.held && !d[16]);
    this.reticle.style.left = (c.x + 1) * 50 + '%';
    this.reticle.style.top = (1 - c.y) * 50 + '%';
    this.reticle.classList.toggle('hit', d[16] > .1);
    this.reticle.classList.toggle('miss', d[16] < 0);
    this.reticle.style.setProperty('--kick', h.save[9] ? 1 : 1 + d[15] * .39);
    for (let i=0; i<12; i++) {
      const j = 40 + 10*i;
      const tag = this.popups[i];
      const age = d[j+5];
      tag.hidden = d[j] !== 2 || age > .78 || !d[j+9];
      if (tag.hidden) continue;
      const [u,v] = project(x.input,d[j+6],d[j+7],d[j+8]);
      tag.style.left = (u+1)*50 + '%';
      tag.style.top = `calc(${(1-v)*50}% - ${20+(h.save[9]?0:age*68)}px)`;
      tag.style.opacity = Math.min(1, (.78-age)*3.8);
      set(tag, '+' + number(d[j+9]));
    }
    // A wide shot can both crack a plate and catch several embers. Report
    // the shells that actually fit, alongside the primary hit, once.
    let note = lesson && !ready ? h.label(13,more[11] + (c.touch ? 100 : 0)) : d[32] ? h.messages[d[32]] :
      d[1] === 0 && d[26] === 0 && !ready ? (c.touch ? 'Tap a duck to shoot' : 'Aim and click to shoot') : '';
    if (more[33] && (d[32] === 18 || d[32] >= 22)) {
      const shells = more[34] ? ` · +${more[34]} shell${more[34]===1?'':'s'}` : '';
      note = `${d[32]===25?'':note+' · '}+${more[33]}${shells}`;
    }
    if (this.encounter.hidden && d[39] > 0) {
      const act = Math.floor(d[2] / 6);
      set($('strong',this.card), h.legends[act].name);
      set($('span',this.card), h.label(15,act));
      this.card.hidden = false;
    }
    this.encounter.hidden = d[39] <= 0;
    if (!this.encounter.hidden) {
      const legend = h.legends[Math.floor(d[2]/6)];
      if (more[24] >= 2.7 || d[32]) this.card.hidden = true;
      this.legendName.hidden = !this.card.hidden;
      set(this.legendName, note || (trial?'Practice':'Bonus') + ' · ' + legend.name);
      note = '';
      if (this.armour.childElementCount!==legend.armour) this.armour.innerHTML='<i></i>'.repeat(legend.armour);
      for (let i=0;i<legend.armour;i++) this.armour.children[i].classList.toggle('lit',i<d[39]);
    }
    this.note.hidden = !note;
    this.note.classList.toggle('bonus', !!d[32] && d[32] !== 7 && d[32] !== 12 && d[32] !== 19);
    this.note.classList.toggle('lesson', lesson);
    if (note) set(this.note, note);
    $('.target',node).classList.toggle('met',!endless && !trial && !lesson && d[7] >= card.goal);
  }
}
