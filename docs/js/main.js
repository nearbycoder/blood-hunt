import { supportedModes } from '../host/xr/session.js';
import { Hunt, ENDLESS, RANGE, SAVE, LEGACY_SAVE, PHASE, SCHOOL } from './game.js';
import { Runtime } from './runtime.js';
import { Offline } from './offline.js';
import { LINK, pack, unpack, summary, previous, applySave } from './progress.js';
import { $, $$, icon, number, tool, btn, acts, regions, missions, armory, settings, headset, bindings, logbook, review, wardrobe, legends, legendCards, offlinePanel } from './view.js';

const LIVE = 'https://nearbycoder.github.io/blood-hunt/';
const modal = $('#modal');
const content = $('#dialog-content');
const nav = $('#nav');
const strip = $('#regions');
const links = $$('#links a');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let tab = matchMedia('(pointer:coarse)').matches ? 1 : 0;
let zone = 0, weapon = 0, practiceZone = 0, lastFocus, notifyTimer, dialogType = '';
let runtime, offered;
const offline = new Offline(mode=>{
  const saved=mode==='ready' && document.querySelector('.offline-link[data-mode="saving"]');
  showOfflineLinks(mode);
  if (modal.open && dialogType==='offline' && mode!=='hidden') {
    dialog('offline',offlinePanel(mode));
  } else if (saved) {
    notice('Ready for offline play');
  }
});

function showOfflineLinks(mode) {
  const ready=mode==='ready';
  const label=ready?'Ready offline':mode==='saving'?'Downloading…':mode==='removing'?'Removing…':'Play offline · 15 MB';
  for (const button of $$('.offline-link')) {
    button.hidden=mode==='hidden';
    button.dataset.mode=mode;
    button.innerHTML=icon(ready?'check':'download') + label;
  }
}
export let hunt;

function updateNav() {
  nav.classList.toggle('scrolled', scrollY > 30);
  const cutoff = Math.max(nav.offsetHeight+30, innerHeight * .32);
  let current = links[0];
  for (const link of links) if ($(link.hash).getBoundingClientRect().top <= cutoff) current = link;
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 3) current = links.at(-1);
  for (const link of links) {
    if (current === link) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}

function menu(open) {
  nav.classList.toggle('expanded',open);
  const toggle = $('#nav-toggle');
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open ? 'Close navigation' : 'Open navigation');
  toggle.innerHTML = icon(open ? 'x' : 'menu');
}

function notice(message) {
  clearTimeout(notifyTimer);
  const el = $('#notice');
  (modal.open ? modal : document.body).appendChild(el);
  el.textContent = message;
  el.classList.add('visible');
  notifyTimer = setTimeout(() => el.classList.remove('visible'),2400);
}

function dialog(type, body) {
  dialogType = type;
  modal.classList.toggle('wide',type === 'shop');
  content.innerHTML = tool('close','Close','x','dialog-close') + body;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}

function fail(error) {
  console.error(error);
  dialog('error', `<div class="eyebrow">${icon('target')} Blood Hunt</div>
    <h2 id="dialog-title">Hunt interrupted</h2><p id="error-message"></p>
    <div class="actions">${btn('refresh','Reload page','restart','primary')}${btn('close','Back')}</div>`);
  $('#error-message').textContent = error.message || 'Please reload the page to try again.';
}

function showBindings() {
  $('#guide-controls').innerHTML = bindings(tab);
  if (modal.open && dialogType === 'bindings') $('.bindings',content).innerHTML = bindings(tab);
}

function showAudio() {
  for (const toggle of $$('.audio-switch')) {
    toggle.title = hunt.save[6] ? 'Mute sound' : 'Enable sound';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.innerHTML = icon(hunt.save[6] ? 'audio' : 'mute');
  }
  runtime.audio.update(hunt);
}

function showZone(id, scroll = true, smooth = true) {
  zone = Math.min(hunt.zones.length - 1,Math.max(0,id));
  const act = Math.floor(zone / 6);
  if (strip.dataset.act !== String(act)) {
    strip.dataset.act = act;
    strip.innerHTML = regions(hunt,act);
    smooth = false;
  }
  for (const button of $$('#acts button')) button.setAttribute('aria-pressed',String(Number(button.dataset.n) === act));
  const cards = $$('.region',strip);
  for (const card of cards) card.setAttribute('aria-pressed', String(Number(card.dataset.n) === zone));
  const item = cards[zone % 6];
  if (scroll) {
    const edge = item.getBoundingClientRect(), view = strip.getBoundingClientRect();
    if (!smooth || edge.left < view.left - 2 || edge.right > view.right + 2)
      strip.scrollTo({left:item.offsetLeft - cards[0].offsetLeft,behavior:reduced || !smooth ? 'instant' : 'smooth'});
  }
  $('[data-action="prev-zone"]').disabled = zone === 0;
  $('[data-action="next-zone"]').disabled = zone === hunt.zones.length - 1;
  const stars = Array.from({length:6},(_,i)=>hunt.stars(zone * 6 + i)).reduce((a,b)=>a+b,0);
  $('#region-title').innerHTML = `${hunt.zones[zone]} <small>${icon('star')} ${stars} / 18</small>`;
  $('#campaign').innerHTML = missions(hunt,zone);
  $('#endless-high').textContent = number(hunt.save[10]);
}

function showArmory() {
  const html = armory(hunt,weapon,practiceZone);
  $('#equipment').innerHTML = html;
  $('#balance').textContent = number(hunt.save[1]);
  if (modal.open && dialogType === 'shop') {
    $('.shop',content).innerHTML = html;
    $('.wallet span',content).textContent = number(hunt.save[1]);
  }
}

function refreshProfile() {
  const {stars,cleared} = summary(hunt.save);
  $('#star-total').textContent = stars + ' / ' + ENDLESS * 3;
  for (const link of $$('.lesson-link')) link.hidden = !!hunt.extra[15] || cleared > 2;
  for (const label of $$('[data-action="play"] span',$('#site'))) {
    label.textContent = cleared === ENDLESS ? 'Replay' : cleared ? 'Continue' : 'Play now';
    label.parentElement.title = 'Level ' + (hunt.next+1) + ' · ' + hunt.stages[hunt.next].name;
  }
  weapon = hunt.save[3];
  $('#acts').innerHTML = acts(hunt);
  $('#legends .trophies').innerHTML = legendCards(hunt);
  delete strip.dataset.act;
  showZone(hunt.next / 6 | 0,true,false);
  showArmory();
  showAudio();
}

function returnHome() {
  refreshProfile();
  if (lastFocus?.isConnected) lastFocus.focus({preventScroll:true});
  else $('.hero [data-action="play"]').focus({preventScroll:true});
}

function play(stage, gun=weapon, ground=practiceZone) {
  if (hunt.phase === PHASE.home) lastFocus = modal.open ? $('.hero [data-action="play"]') : document.activeElement;
  modal.close();
  menu(false);
  runtime.play(stage,gun,ground);
}

async function vrDialog(message = '') {
  const available = runtime.canVR;
  dialog('vr',headset(hunt,available,''));
  if (message) $('.headset p').textContent = message;
  if (!available) return;
  const enter = $('[data-action="launch-vr"]');
  enter.disabled = true;
  enter.textContent = 'Preparing…';
  try {
    await runtime.prepareVR();
    enter.innerHTML = icon('vr') + 'Enter VR';
    enter.disabled = false;
  } catch (error) { fail(error); }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(LIVE);
    notice('Game link copied');
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('.copy span'));
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    notice('Link selected. Use your copy command.');
  }
}

async function copySave() {
  const url = new URL('./', location.href);
  url.hash = pack(hunt.save);
  try {
    await navigator.clipboard.writeText(url.href);
    notice('Save link copied');
  } catch {
    const input = $('.save-url',content);
    if (!input) return;
    input.hidden = false;
    input.value = url.href;
    input.select();
    notice('Copy the selected save link');
  }
}

function offerSave(words, backup = false) {
  if (!words) { notice('Incomplete save link. Copy a fresh link from the hunt log.'); return; }
  if (hunt.phase !== PHASE.home || runtime.pending) {
    notice('Return to the main menu before opening a save link');
    return;
  }
  offered = words;
  dialog('review',review(hunt,words,backup));
}

function readLink() {
  if (!location.hash.startsWith(LINK)) return;
  const words = unpack(location.hash);
  history.replaceState(history.state,'',location.pathname+location.search);
  offerSave(words);
}

function setPref(name, on) {
  hunt.action(name,on);
  if (hunt.save[6]) runtime.audio.unlock();
  showAudio();
  if (modal.open) {
    const toggle = $(`[data-pref="${name}"]`,content);
    if (toggle) toggle.setAttribute('aria-checked',String(on));
  }
  runtime.redraw();
}

function transact(action, value) {
  const buy = action === 'upgrade' || !(hunt.save[2] & (1 << value));
  if (!hunt.action(action,value)) { notice('Earn more coins by finishing hunts'); return; }
  runtime.audio.unlock();
  runtime.audio.play(buy ? 71 : 65);
  showArmory();
  runtime.redraw();
  const what = action === 'upgrade' ? hunt.mods[value] + ' upgraded' : hunt.guns[value] + ' equipped';
  notice(what);
}

async function handle(trigger) {
  const { action, pref, n } = trigger.dataset;
  const id = Number(n);
  const keyboard = trigger.matches(':focus-visible');
  const container = modal.open ? content : document;
  switch (action) {
    case 'play': play(hunt.next); break;
    case 'endless': play(ENDLESS); break;
    case 'lesson': play(SCHOOL); break;
    case 'level': play(id); break;
    case 'retry': play(hunt.hud[1],hunt.hud[28],hunt.hud[2]); break;
    case 'practice': play(RANGE); break;
    case 'next-gun': play(RANGE,(hunt.hud[28]+1) % hunt.guns.length,hunt.hud[2]); break;
    case 'range-exit': {
      const selected = hunt.hud[28];
      runtime.exit();
      weapon = selected;
      showArmory();
      location.hash = 'armory';
      $('#armory').scrollIntoView();
      break;
    }
    case 'next': play(hunt.hud[1]+1); break;
    case 'act': showZone(Math.max(6*id,Math.min(6*id+5,Math.floor(hunt.next/6)))); break;
    case 'zone': showZone(id); break;
    case 'legends': dialog('legends',legends(hunt)); break;
    case 'legend':
      practiceZone = hunt.legends[id].zone;
      play(RANGE,hunt.save[3],practiceZone);
      break;
    case 'visit':
      practiceZone = zone;
      play(RANGE,hunt.save[3],zone);
      break;
    case 'prev-zone': showZone(zone-1); break;
    case 'next-zone': showZone(zone+1); break;
    case 'weapon': weapon = id; showArmory(); break;
    case 'equip': transact('equip',weapon); break;
    case 'upgrade': transact('upgrade',id); break;
    case 'controls': tab = id; showBindings(); break;
    case 'vr': await vrDialog(); break;
    case 'launch-vr':
      modal.close();
      try { await runtime.enterVR(); }
      catch (error) { await vrDialog(error.message); }
      break;
    case 'copy': await copy(); break;
    case 'log':
      if (hunt.phase === PHASE.home) dialog('log',logbook(hunt,previous()));
      break;
    case 'fox':
      if (hunt.looks[id]) dialog('fox',wardrobe(hunt,id));
      break;
    case 'style':
      if (!hunt.action('style',id)) break;
      runtime.audio.unlock();
      runtime.audio.play(65,.35,1.28);
      dialog('fox',wardrobe(hunt,hunt.hud[37]));
      notice(id ? hunt.looks[id-1].name+' equipped' : 'Your fox will wear the newest look');
      break;
    case 'copy-save': await copySave(); break;
    case 'backup': offerSave(previous(),true); break;
    case 'accept-save':
      if (dialogType !== 'review' || !offered) break;
      if (!applySave(hunt,offered)) { notice('Enable browser storage to transfer saves'); break; }
      modal.close();
      refreshProfile();
      notice('Progress restored. Settings unchanged.');
      break;
    case 'exit-vr': await runtime.xr?.end(); break;
    case 'sound': setPref('audio',!hunt.save[6]); break;
    case 'toggle': setPref(pref,trigger.getAttribute('aria-checked') !== 'true'); break;
    case 'close': modal.close(); break;
    case 'pause': runtime.pause(); break;
    case 'resume': runtime.togglePause(); break;
    case 'reload': hunt.action('reload'); runtime.canvas.focus(); break;
    case 'focus': runtime.controls.toggle = !runtime.controls.toggle; runtime.canvas.focus(); break;
    case 'levels':
    case 'home':
      runtime.exit();
      location.hash = action === 'levels' ? 'levels' : 'play';
      $(location.hash).scrollIntoView();
      break;
    case 'full':
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>notice('Fullscreen is unavailable here'));
      runtime.canvas.focus();
      break;
    case 'offline': dialog('offline',offlinePanel(offline.mode)); break;
    case 'offline-confirm': dialog('offline',offlinePanel('confirm')); break;
    case 'offline-save': await offline.save(); break;
    case 'offline-remove': await offline.remove(); break;
    case 'settings':
      dialog('settings',`<div class="eyebrow">${icon('gear')} Preferences</div><h2 id="dialog-title">Settings</h2>${settings(hunt)}
        <div class="actions">${btn('close','Done','check','primary')}${btn('help','Controls','book')}</div>
        <button class="btn link offline-link" data-action="offline" hidden></button>`);
      showOfflineLinks(offline.mode);
      break;
    case 'help':
      dialog('bindings',`<h2 id="dialog-title">Controls</h2><div class="bindings">${bindings(tab)}</div><div class="actions">${btn('settings','Settings','prev')}</div>`);
      break;
    case 'shop':
      weapon = hunt.hud[1] === RANGE ? hunt.hud[28] : hunt.save[3];
      dialog('shop',`<div class="eyebrow">${icon('shells')} Loadout</div><div class="section-head">
        <h2 id="dialog-title">The armory</h2><div class="wallet">${icon('coin')}<span>${number(hunt.save[1])}</span></div></div>
        <div class="shop">${armory(hunt,weapon,practiceZone)}</div><div class="actions">${btn('close','Back to hunt','prev')}</div>`);
      break;
    case 'refresh': location.reload(); break;
  }
  if (keyboard && !trigger.isConnected && n !== undefined) {
    $(`[data-action="${action}"][data-n="${id}"]`,container)?.focus({preventScroll:true});
  }
}

async function init() {
  const supported = supportedModes().catch(() => ({vr:false}));
  if (!reduced) {
    $('.sparks').innerHTML = Array.from({length:25}, (_,i) => {
      const left = (i * 43.8) % 95, bottom = (i * 17.1) % 45;
      return `<i style="left:${left}%;bottom:${bottom}%;--time:${4.4+i%6}s;--delay:-${i*1.29}s"></i>`;
    }).join('');
  }
  showBindings();
  hunt = await Hunt.load();
  let saved = false;
  for (const key of [SAVE, LEGACY_SAVE]) {
    try {
      if (!hunt.restore(JSON.parse(localStorage.getItem(key)))) continue;
      saved = true;
      // Keep the original intact as a backup for the first release.
      if (key === LEGACY_SAVE) localStorage.setItem(SAVE, JSON.stringify([...hunt.save]));
    } catch { /* Storage can be unavailable in a private tab. */ }
    if (saved) break;
  }
  if (reduced && !saved) hunt.action('steady',true);
  hunt.onsave = words => {
    try { localStorage.setItem(SAVE,JSON.stringify([...words])); }
    catch { notice('Progress will last until you close this tab'); }
  };
  runtime = new Runtime(hunt,returnHome,fail);
  refreshProfile();
  offline.check();
  readLink();
  addEventListener('hashchange',readLink);
  if (location.hash === '#legends' || links.some(a => a.hash === location.hash)) $(location.hash).scrollIntoView({behavior:'instant'});
  updateNav();
  document.documentElement.dataset.loaded = 'true';
  const updateXR = async () => { runtime.canVR = (await supportedModes()).vr; };
  navigator.xr?.addEventListener('devicechange',updateXR);
  runtime.canVR = (await supported).vr;
  if (runtime.canVR) {
    tab = 2;
    showBindings();
    runtime.prepareVR().catch(() => {});
  }
}

const ready = init().catch(fail);
// The trailer stays out of the offline download.
$('#trailer source').addEventListener('error',()=>notice('Go online to watch the trailer'));
$('#nav-toggle').addEventListener('click',()=>menu(!nav.classList.contains('expanded')));
document.addEventListener('change', e => {
  if (e.target.matches('.range-select')) {
    practiceZone = Number(e.target.value);
    for (const select of $$('.range-select')) select.value = String(practiceZone);
  }
});
document.addEventListener('click', async e => {
  if (!e.composedPath().includes($('#nav-toggle')) && nav.classList.contains('expanded')) menu(false);
  if (e.target === modal) { modal.close(); return; }
  const trigger = e.target.closest('button[data-action]');
  if (!trigger || trigger.disabled) return;
  if (!runtime) await ready;
  if (!runtime && trigger.dataset.action !== 'refresh' && trigger.dataset.action !== 'close') return;
  try { await handle(trigger); }
  catch (error) { fail(error); }
});
document.addEventListener('keydown',e => {
  if (e.code === 'Escape' && nav.classList.contains('expanded')) menu(false);
});
modal.addEventListener('close',()=> {
  if (modal.open) return;
  offered = null;
  document.body.appendChild($('#notice'));
  dialogType = '';
});
addEventListener('scroll',updateNav,{passive:true});
addEventListener('resize',updateNav);
