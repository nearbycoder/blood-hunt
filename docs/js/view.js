import { ENDLESS, PHASE, RANGE, SCHOOL, ZONES, guideEnabled, effectsEnabled } from './game.js';
import { summary } from './progress.js';

export const $ = (selector, node = document) => node.querySelector(selector);
export const $$ = (selector, node = document) => Array.from(node.querySelectorAll(selector));
export const icon = id => `<svg aria-hidden="true"><use href="assets/icons.svg#${id}"/></svg>`;
export const number = n => n.toLocaleString('en-US');
export const pad = n => String(n).padStart(2, '0');
export const btn = (cmd, label, glyph, css = 'ghost', attr = '') => `<button class="btn ${css}" data-action="${cmd}" ${attr}>${glyph ? icon(glyph) : ''}${label}</button>`;
export const tool = (cmd, label, glyph, css = '') =>
  `<button class="icon-button ${css}" data-action="${cmd}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
const coin = value => `<span class="coins">${icon('coin')}${number(value)}</span>`;
const stars = n => `<span class="stars" aria-label="${n} of 3 stars">${[1,2,3].map(k => `<i class="${k <= n ? 'lit' : ''}">${icon('star')}</i>`).join('')}</span>`;
const levelTitle = (id, zone) => id === SCHOOL ? `First steps · ${zone}` : id === RANGE ? `Test fire · ${zone}` : id === ENDLESS ? `Endless · ${zone}` : `Level ${pad(id + 1)} · ${zone}`;

const objective = stage => stage.objective;

const chapters = ['Home Waters', 'Wild Frontiers', 'Legends'];
export function acts(h) {
  return chapters.map((title, i) => {
    const wins = Math.max(0, Math.min(36, h.hud[31] - 36 * i));
    return `<button data-action="act" data-n="${i}" aria-pressed="false">
      <small>Act ${['I','II','III'][i]}</small>
      <span>${title}</span>
      <b aria-label="${wins} of 36 levels cleared">${wins === 36 ? icon('check') : ''} ${wins} / 36</b>
      <i style="width:${wins / 36 * 100}%"></i>
    </button>`;
  }).join('');
}

// Keep the landmark inside each narrower location card.
const focal = [77,34,67,39,52,67,2,8,98,98,4,82,85,1,14,88,3,74];
export function regions(h, act) {
  return h.zones.slice(act * 6, act * 6 + 6).map((zone, n) => {
    const i = act * 6 + n;
    const locks = h.next < i * 6;
    return `<button class="region" data-action="zone" data-n="${i}" aria-pressed="false">
      <img src="assets/art/${ZONES[i]}.webp" style="object-position:${focal[i]}% center" alt="" loading="lazy" width="1902" height="827">
      <span class="region-state">${locks ? icon('lock') : icon('pin')}</span>
      <span class="region-name"><small>Levels ${pad(i * 6 + 1)}–${pad((i + 1) * 6)}</small>${zone}</span>
    </button>`;
  }).join('');
}

export function missions(h, zone) {
  return h.stages.slice(6 * zone, 6 * zone + 6).map((stage, n) => {
    const id = 6 * zone + n;
    const locked = id > h.next;
    const best = h.best(id);
    const count = h.stars(id);
    return `<button class="level" data-action="level" data-n="${id}" ${locked ? 'disabled' : ''}
      title="${locked ? 'Complete level ' + id + ' to unlock' : 'Play ' + stage.name} · ${objective(stage)}">
      <span class="rank">${pad(id + 1)}</span>
      <span class="stage-name">${stage.name}<small>${h.rules[stage.rule]}${h.label(14,id) ? ' · ' + h.label(14,id) : ''}${best ? ' · Best ' + number(best) : ''}</small></span>
      ${locked ? icon('lock') : count ? stars(count) : icon('play')}
    </button>`;
  }).join('');
}

const notes = [
  'Two quick shots. A reliable double barrel with a forgiving spread.',
  'Five shells per reload. Keep a steady rhythm through a double flight.',
  'A wide spray that can take out four ducks in one shot.',
  'A tight shot that drops a crowned duck in a single hit.',
  'Hold the trigger for a continuous burst. A fast, precise automatic.',
  'Heavy shot for dense flocks. Each blast hits up to three birds.',
  'A drum of twelve shells for sustained automatic fire.',
  'Enough power to drop four crowned ducks in a single blast.',
  'Hold to spray a rapid stream. Each hit restores twice as much Focus. Pump it to refill.',
  'Line up one duck at a time. Every catch scores 50% more points. Hold it to the sky to recharge.',
  'A wide vortex that sweeps up to four birds, even crowned ones. Shake it to rewind.',
  'Hold for heavy automatic fire. Every third catch in a streak returns a shell. Dip it to the lake to refill.',
];
const rows = [[0,350],[351,350],[701,350],[1052,350],[0,370],[371,321],[692,364],[1056,346],
  [0,356],[357,317],[675,381],[1057,345]];
function gunImage(i) {
  const [y, height] = rows[i];
  const src = `assets/art/armory-${Math.floor(i / 4)}.webp`;
  return `<span aria-hidden="true" class="gun-art" style="aspect-ratio:1122/${height};background-image:url(${src});background-position:50% ${y / (1402 - height) * 100}%"></span>`;
}

export function armory(h, selected, practiceZone) {
  const info = h.info(3, selected);
  const [price, capacity, cycle, reload, cone] = info;
  const balance = h.save[1];
  const owned = h.save[2] & (1 << selected);
  const equipped = h.save[3] === selected;
  const buy = owned ? 'Equip' : `Unlock ${coin(price)}`;
  const stats = [`${capacity} shells`, `${reload.toFixed(2)} s`, `${(Math.atan(cone) * 360 / Math.PI).toFixed(1)}°`, `${(1 / cycle).toFixed(1)} / s`];
  return `<div class="workbench">
    <div class="weapon-view">
      <div class="gun-label">
        <span class="eyebrow">Weapon ${pad(selected + 1)} <i>/</i> ${pad(h.guns.length)}</span>
        ${equipped ? `<span class="equipped">${icon('check')} Equipped</span>` :
          btn('equip', buy, owned ? 'gun' : '', 'primary', !owned && balance < price ? 'disabled title="Earn coins by completing hunts"' : '')}
      </div>
      <div class="weapon-art">${gunImage(selected)}</div>
      <h3>${h.guns[selected]}</h3><p>${notes[selected]}</p>
      ${h.hud[34] ? `<div class="range-bar">
        <label>${icon('pin')}<select class="range-select" aria-label="Practice ground">
          ${h.zones.map((zone,i) => `<option value="${i}" ${i===practiceZone?'selected':''}>${zone}</option>`).join('')}
        </select>${icon('down')}</label>
        ${btn('practice','Test fire','target','ghost','title="Try for 20 seconds without spending coins"')}
      </div>` : ''}
    </div>
    <div class="mod-list">
      <div class="mod-heading"><h3>Upgrades</h3><span>${[...info.slice(8,12)].reduce((a,b)=>a+b)} / 12</span></div>
      ${h.mods.map((name, m) => {
        const rank = info[8 + m], cost = info[12 + m];
        const disabled = !equipped || !cost || balance < cost;
        return `<div class="mod">
          <div><span>${name} <small>${stats[m]}</small></span>
            <div class="meter" aria-label="${rank} of 3">${[1,2,3].map(k=>`<i class="${rank >= k ? 'filled' : ''}"></i>`).join('')}</div>
          </div>
          <button data-action="upgrade" data-n="${m}" ${disabled ? 'disabled' : ''} aria-label="${name}, ${cost ? cost + ' coins' : 'maxed'}">
            ${cost ? coin(cost) : 'Max'}
          </button>
        </div>`;
      }).join('')}
      <p>${!equipped ? (owned ? 'Equip this weapon to upgrade it.' : 'Unlock this weapon to equip and upgrade it.') :
        'Spend coins earned on your hunts. Upgrades are permanent.'}</p>
    </div>
  </div><div class="rack" aria-label="Choose a weapon">${h.guns.map((name, i) =>
    `<button data-action="weapon" data-n="${i}" aria-label="${name}" title="${name}" aria-pressed="${selected===i}">
      ${gunImage(i)}${i === h.save[3] ? icon('check') : (h.save[2] & (1 << i)) ? '' : icon('lock')}
    </button>`).join('')}</div>`;
}

const controls = [
  [['Aim & shoot','Move + click'], ['Focus','Hold Shift or right-click'], ['Reload','R, then again in the bright zone'], ['Move on dock','A / D when enabled'], ['Pause','Esc or P']],
  [['Aim & shoot','Tap a duck'], ['Automatic fire','Hold and drag'], ['Slow time','Tap Focus'], ['Reload','Tap the shells, twice for speed'], ['Pause','Tap Ⅱ']],
  [['Aim & shoot','Point + trigger or pinch'], ['Load','Grab shells, drop them in, flick shut'], ['Steady the gun','Hold under the barrels'], ['Focus','Gun hand grip or pinch Focus'], ['Quick load','A / X or pinch Shots'], ['Pause','B / Y or aim at Pause'], ['Shell table','Drag its brass handle'], ['Recenter','Click either stick']],
];
export function bindings(tab) {
  return `<div class="tabs" role="group" aria-label="Control scheme">${['Mouse','Touch','Quest'].map((label, i) =>
    `<button data-action="controls" data-n="${i}" aria-pressed="${tab===i}">${icon(['mouse','touch','vr'][i])}${label}</button>`).join('')}</div>
    <dl>${controls[tab].map(([key, value])=>`<div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl>
    <p>${['Keyboard aim uses the arrow keys. Press Space to shoot.', 'On a smaller screen, turn your phone sideways for a wider view.', 'Sit facing the flock. Your starting position sets the center of the dock.'][tab]}</p>`;
}

const options = [
  ['moving','Dock movement','Use A / D or the left stick to slide sideways.',h=>h.save[4]],
  ['assist','Aim assist','Gives your shot a wider margin.',h=>h.save[5]],
  ['audio','All sound','Mute the game without changing the choices below.',h=>h.save[6]],
  ['music','Music','Play the soundtrack during a hunt.',h=>h.save[7]],
  ['guide','Guide voice','Hear tips and hunt results. Written cues stay on.',h=>guideEnabled(h.save)],
  ['effects','Sound effects','Hear the lake, duck calls, shots and reloads.',h=>effectsEnabled(h.save)],
  ['lefty','Left-handed','Holds the gun on the left by default.',h=>h.save[8]],
  ['steady','Reduced effects','Soften recoil and muzzle flashes.',h=>h.save[9]],
  ['handload','Load by hand','In VR, take shells from the table and snap the gun shut.',h=>!h.extra[16]],
];
export function settings(h, compact = false) {
  return `<div class="options">${options.slice(0,compact ? 1 : options.length).map(([id, name, hint, on]) =>
    `<button role="switch" aria-checked="${!!on(h)}" data-action="toggle" data-pref="${id}"><span>${name}<small>${hint}</small></span><i></i></button>`).join('')}</div>`;
}
export function headset(h, available, message) {
  return `<div class="headset">
    <div class="eyebrow">${icon('vr')} WebXR</div>
    <h2 id="dialog-title">${available ? 'Ready for VR?' : 'Play on Quest'}</h2>
    <p>${message || (available ? 'Face forward and sit comfortably. Point either controller at the flock and squeeze the trigger.' :
      'Open this link in Meta Quest Browser, then choose Enter VR. You can also play the full game here with a mouse or touch.')}</p>
    ${available ? '' : `<button class="copy" data-action="copy"><span>nearbycoder.github.io/blood-hunt/</span>${icon('copy')}</button>`}
    ${h.phase===PHASE.home && (h.save[11] || h.save[1] || h.hud[31]) ? btn('log','Transfer progress','book','link open-log') : ''}
    ${settings(h, true)}
    <div class="actions">${available ? btn('launch-vr', 'Enter VR', 'vr', 'primary') : btn('play', 'Play in browser', 'play', 'primary')}
    ${btn('close','Back')}</div>
  </div>`;
}

export function intro(h, touch) {
  const { hud, current } = h;
  const legend = hud[1]===RANGE && hud[2]%6===5 ? h.legends[Math.floor(hud[2]/6)] : undefined;
  const instruction = legend ? `First up · ${legend.name} · ${legend.armour} armor` : current.note || current.instruction || (hud[1]===SCHOOL ? 'Nothing here is timed' : touch ? 'Tap to shoot · Tap Focus to slow time' : 'Click to shoot · Hold Shift to slow time');
  const dare = h.extra[5] ? `<p class="wager">${icon('star')}Fox’s dare · ${h.words(0)} ${coin(h.extra[9])}</p>` : '';
  return `<div class="brief">
    <div class="eyebrow">${icon('pin')}${levelTitle(hud[1], h.zones[hud[2]])}</div>
    <h2>${hud[1]===RANGE ? h.guns[hud[28]] : current.name}</h2><h3>${objective(current)}</h3>
    <p>${instruction}</p>${dare}<div class="start-line"><i></i></div>
  </div>`;
}

export function pausePanel(h, canVR) {
  const {hud} = h;
  return `<div class="card pause-card" role="group" aria-label="Game paused">
    <div class="eyebrow">${levelTitle(hud[1],h.zones[hud[2]])}</div>
    <h2>Paused</h2><p>${objective(h.current)}</p>
    ${h.extra[5] ? `<p class="wager">Fox’s dare · ${h.extra[6] ? h.words(2) : h.words(0)}</p>` : ''}
    <div class="menu-list">
      ${btn('resume','Resume','play','primary')}
      ${btn('retry','Restart','restart')}
      ${btn('shop','Armory','gun')}
      ${btn('settings','Settings','gear')}
      ${canVR ? btn('vr','Enter VR','vr') : ''}
      ${hud[1]===RANGE ? btn('range-exit','Leave range','prev') : btn('home','Main menu','home')}
    </div>
  </div>`;
}

export function results(h) {
  const d=h.hud, won=d[21], endless=d[1]===ENDLESS, last=d[1]===ENDLESS-1;
  const actEnd = won && (d[1]+1) % 36 === 0;
  if (d[1] === RANGE) {
    return `<div class="card result-card trial" role="group" aria-label="Practice results">
      <div class="eyebrow">${icon('target')}Range report · ${h.zones[d[2]]}</div>
      <h2>${h.guns[d[28]]}</h2>
      ${gunImage(d[28])}
      <div class="tally">
        <div><strong>${d[8]}</strong>Ducks</div>
        <div><strong>${d[24]}%</strong>Accuracy</div>
        <div><strong>${d[11]}</strong>Best streak</div>
        <div><strong>${number(d[9])}</strong>Score</div>
      </div>
      <div class="actions">${btn('next-gun','Next weapon','arrow','primary')}${btn('retry','Try again','restart')}</div>
      <div class="minor-actions">${btn('range-exit','Armory','gun','link')}${btn('play','Campaign','play','link')}</div>
    </div>`;
  }
  if (d[1] === SCHOOL) {
    return `<div class="card result-card trial" role="group" aria-label="Lesson complete">
      <div class="eyebrow">${icon('star')}First steps</div>
      <h2>You’re a natural</h2>
      <p>${d[23] ? `Here’s ${coin(d[23])} to start you off.` : 'The flock is waiting.'}</p>
      <div class="actions">${btn('play','Start hunting','arrow','primary')}${btn('retry','Once more','restart')}</div>
      <div class="minor-actions">${btn('home','Home','home','link')}</div>
    </div>`;
  }
  const title=endless ? 'Flight over' : won ? last ? 'Campaign complete' : actEnd ? 'Act complete' : 'Level clear' : 'Try again';
  const full = h.save[1] === 9999999;
  const bonus = n => full ? '' : ` · +${coin(n)}`;
  const main = won && !last ? btn('next',actEnd ? 'Next act' : 'Next level','arrow','primary') : won && last ?
    btn('endless','Play endless','endless','primary') : btn('retry','Play again','restart','primary');
  const reason = actEnd ? last ? 'All 108 hunts cleared' : `Up next · ${chapters[(d[1]+1)/36]}` : endless ? `${d[8]} ducks · ${d[6]} escaped` : won ?
    `${d[7]} / ${h.current.goal} · ${h.rules[h.current.rule]}` : `${d[7]} / ${h.current.goal} · ${objective(h.current)}`;
  return `<div class="card result-card" role="group" aria-label="Hunt results">
    <div class="result-title">
      <div class="eyebrow">${levelTitle(d[1],h.zones[d[2]])}</div>
      <h2>${title}</h2>
      ${won ? stars(d[22]) : ''}
      <p>${reason}</p>
      ${d[39]===-1 ? `<div class="bounty">${icon('star')} ${h.legends[Math.floor(d[2]/6)].name} caught${bonus(h.legends[Math.floor(d[2]/6)].bounty)}</div>` :
        d[39]===-2 ? '<p class="flew">Legend escaped · Stars protected</p>' : ''}
      ${h.extra[6]===1 ? `<div class="bounty dare-won">${icon('star')} Fox’s dare done${bonus(h.extra[9])}</div>` : ''}
      ${d[38] ? foxLink(h,true) : ''}
    </div>
    <div class="result-stats">
      <div class="tally">
        <div><strong>${number(d[9])}</strong>${d[25] ? 'New best' : 'Score'}</div>
        <div><strong>${d[24]}%</strong>Accuracy</div>
        <div><strong>${d[11]}</strong>Best streak</div>
        <div><strong>${coin(d[23])}</strong>${full?'Bank full':'Total coins won'}</div>
      </div>
      ${h.words(1) && !d[38] ? `<p class="teaser">${h.words(1)}</p>` : ''}
      <div class="actions">${main}${btn('shop','Armory','gun')}</div>
      <div class="minor-actions">${won ? btn('retry','Replay','restart','link') : ''}${btn('levels','Levels','levels','link')}${btn('home','Home','home','link')}</div>
    </div>
  </div>`;
}

function snapshot(h, words, label) {
  const {cleared, stars:total, zone} = summary(words);
  return `<section class="snapshot">
    <img src="assets/art/${ZONES[zone]}.webp" alt="" style="object-position:${focal[zone]}% center">
    <div><small>${label} · ${cleared} / ${ENDLESS} cleared</small>
      <h3>${h.zones[zone]}</h3>
      <div>${icon('star')} ${total} ${coin(words[1])} ${icon('gun')} ${h.guns[words[3]]}</div>
    </div>
  </section>`;
}

export function logbook(h, backup) {
  return `<div class="eyebrow">${icon('book')} Campaign</div>
    <h2 id="dialog-title">Hunt log</h2>
    ${snapshot(h,h.save,'This device')}
    <div class="tally records">
      <div><strong>${number(h.save[11])}</strong>Ducks</div>
      <div><strong>${number(h.save[12])}</strong>Best streak</div>
      <div><strong>${number(h.save[10])}</strong>Endless</div>
      <div><strong>${summary(h.save).weapons} / ${h.guns.length}</strong>Guns</div>
    </div>
    <div class="log-links">
      ${foxLink(h)}
      <button data-action="legends" class="fox-link">
        <img src="assets/art/legend-2.webp" alt="">
        <span><small>Legends</small>${h.legends.filter((_,i)=>h.save[14] & (1<<i)).length} / 3 caught</span>${icon('next')}
      </button>
    </div>
    <h3>Transfer progress</h3>
    <p>Open the link on Quest or another device. Anyone with the link gets a copy of your save.</p>
    <input type="text" class="save-url" aria-label="Save link" readonly hidden>
    <div class="actions">${btn('copy-save','Copy save link','copy','primary')}${btn('close','Done','check')}</div>
    ${backup ? btn('backup','Review previous save','restart','link open-log') : ''}`;
}

export function review(h, words, backup) {
  return `<div class="eyebrow">${icon('book')} Hunt log</div>
    <h2 id="dialog-title">Use this save?</h2>
    ${snapshot(h,words,backup?'Previous save':'From link')}
    ${snapshot(h,h.save,'This device')}
    <p>Replace this device’s progress and keep its settings. Undo from the hunt log.</p>
    <div class="actions">${btn('accept-save','Use save','check','primary')}${btn('close','Cancel')}</div>`;
}

function foxLink(h, reward = false) {
  const id=reward ? h.hud[38] : h.hud[37];
  return `<button class="fox-link" data-action="fox" data-n="${id}">
    <img src="assets/art/fox-${id}.webp" alt="">
    <span><small>${reward ? 'Fox gear unlocked' : 'Fox gear · '+(h.hud[36]+1)+' / '+h.looks.length}</small>
    ${h.looks[id].name}</span>${icon('next')}
  </button>`;
}

export function wardrobe(h, id) {
  const look=h.looks[id], locked=id>h.hud[36], auto=!h.save[13], active=h.hud[37]===id;
  const detail=locked ? look.goal : active ? (auto ? 'Wearing newest' : 'Equipped') : 'Unlocked';
  return `<div class="eyebrow">${icon('star')} ${h.hud[36]+1} / ${h.looks.length} looks</div>
    <h2 id="dialog-title">Fox gear</h2>
    <div class="portrait">
      <img src="assets/art/fox-${id}.webp" width="768" height="416" alt="Your fox wearing ${look.name.toLowerCase()}">
      <div><h3>${look.name}</h3><span>${icon(locked?'lock':'check')}${detail}</span></div>
    </div>
    <div class="looks" role="group" aria-label="Preview fox gear">${h.looks.map((item,i)=>`
      <button data-action="fox" data-n="${i}" aria-label="${item.name}${i>h.hud[36]?', '+item.goal:''}" aria-pressed="${i===id}">
        <img src="assets/art/fox-${i}.webp" width="768" height="416" alt="">
        ${i>h.hud[36] ? icon('lock') : i===h.hud[37] ? icon('check') : ''}
      </button>`).join('')}</div>
    <div class="actions dress">
      ${btn('style',locked ? 'Locked' : active && !auto ? 'Equipped' : 'Wear this',locked?'lock':'check','primary',`data-n="${id+1}" ${locked || (active&&!auto) ? 'disabled':''}`)}
      ${btn('style','Wear newest','','ghost',`data-n="0" ${auto ? 'disabled':''}`)}
    </div>
    ${h.phase===PHASE.home ? btn('log','Hunt log','prev','link open-log') : btn('close','Back to results','prev','link open-log')}`;
}
export function legends(h) {
  return `<div class="eyebrow">${icon('star')} Hunt log</div>
    <h2 id="dialog-title">Legends</h2>
    <p>Catch a legend after clearing an act finale to earn its bounty. Practice here for free with your equipped weapon.</p>
    <div class="trophies">${legendCards(h)}</div>
    <div class="actions">${btn('log','Hunt log','prev')}${btn('close','Done','check','primary')}</div>`;
}

export function legendCards(h) {
  return h.legends.map((bird,i)=>{
    const caught=!!(h.save[14] & (1<<i));
    return `<button data-action="legend" data-n="${i}" title="Test fire at ${h.zones[bird.zone]}">
      <img src="assets/art/legend-${i}.webp" loading="lazy" width="768" height="416" alt="">
      <span>
        <small>${caught?icon('check')+' Caught · ':''}Level ${(i+1)*36}</small>
        <strong>${bird.name}</strong>
        <span>${bird.armour} armor · ${coin(bird.bounty)}</span>
      </span>
      <b>${icon('target')} Test fire</b>
    </button>`;
  }).join('');
}
export function offlinePanel(mode) {
  const [title,detail] = {
    available:['Play offline','Keep all 108 hunts, scenery and audio in this browser. The full download takes about 16 MB.'],
    saving:['Downloading…','Keep this tab open while the game checks and saves every file. You can play while it downloads.'],
    ready:['Ready offline','Open this site on this device to play without Wi-Fi. Updates finish installing after you close your game tabs.'],
    retry:['Download interrupted','Check your connection and available storage. Try again to save the full 16 MB game.'],
    confirm:['Remove files?','You’ll need a connection to play again. Your progress, purchases and records stay on this device.'],
    removing:['Removing…','Clearing game files from this browser. Your progress stays on this device.'],
  }[mode];
  const choose = mode==='confirm' ? btn('offline-remove','Remove','x') :
    mode==='ready' ? btn('offline-confirm','Remove files','','link') :
    mode==='saving'||mode==='removing' ? '' : btn('offline-save',mode==='retry'?'Retry':'Download','download','primary');
  return `<div class="eyebrow">${icon(mode==='ready'?'check':'download')} Offline play</div>
    <h2 id="dialog-title">${title}</h2>
    <div class="offline-art" aria-hidden="true">
      ${['ember','aurora','bloodmoon'].map(id=>`<img src="assets/art/${id}.webp" alt="">`).join('')}
    </div>
    <p role="status">${detail}</p>
    <div class="actions">${choose}${btn('close',mode==='confirm'?'Keep files':'Done','check',mode==='ready'||mode==='confirm'?'primary':'ghost')}</div>`;
}
