// A save link is a snapshot, kept in the URL fragment on the client. Device
// preferences (movement, assist, sound, music, handedness, effects, the shell
// table and loading by hand) stay local.
import { ENDLESS, PHASE, SAVE } from './game.js';

export const LINK = '#save=';
export const BACKUP = SAVE + '/previous';
const COUNT = 280;
const STARS = COUNT - ENDLESS;

export function summary(words) {
  const stars = words.slice(STARS);
  const first = stars.indexOf(0);
  const cleared = first === -1 ? ENDLESS : first;
  return {
    cleared,
    stars:stars.reduce((a,b)=>a+b,0),
    zone:Math.min(cleared,ENDLESS-1) / 6 | 0,
    weapons:words[2].toString(2).replaceAll('0','').length,
  };
}

// Detect a truncated or mistyped link. This is a local game and saves are editable.
function checksum(text) {
  let sum=0;
  for (let i=0;i<text.length;i++) sum=(Math.imul(sum,31)+text.charCodeAt(i))>>>0;
  return sum.toString(36);
}

export function pack(words) {
  const copy = [...words];
  copy.fill(0,4,10);
  copy[15] = copy[15] >>> 16 << 16 >>> 0;
  const text = copy.map(n=>n ? n.toString(36) : '').join('.')
    .replace(/\.{4,}/g,run=>'-'+run.length.toString(36)+'-');
  return LINK + text + '_' + checksum(text);
}

export function unpack(hash) {
  if (hash.length > 1900 || !hash.startsWith(LINK)) return null;
  const parts=hash.slice(LINK.length).split('_');
  if (parts.length!==2 || checksum(parts[0])!==parts[1]) return null;
  const text=parts[0].replace(/-([0-9a-z]{1,2})-/g,(_,n)=>'.'.repeat(Math.min(COUNT,parseInt(n,36))));
  if (text.length > 1800 || !/^[a-z0-9.]+$/.test(text)) return null;
  const words=text.split('.').map(n=>n ? parseInt(n,36) : 0);
  if (words.length!==COUNT || words[0]!==2 || words.some(n=>n>0xffffffff)) return null;
  if (words[1]>9999999 || words[2]>4095 || !(words[2]&1) || words[3]>=12 || !(words[2]&(1<<words[3]))) return null;
  if (words[13]>6 || words[14]>7) return null;
  if (words.slice(16,64).some(n=>n>3) || words.slice(STARS).some(n=>n>3)) return null;
  return pack(words)===hash ? words : null;
}

export function previous() {
  try { return unpack(localStorage.getItem(BACKUP) || ''); } catch { return null; }
}

export function applySave(hunt, incoming) {
  if (hunt.phase!==PHASE.home || !incoming) return false;
  const words = [...incoming];
  words.splice(4,6,...hunt.save.slice(4,10));
  // The high half of word 15 counts dares. The low half is this device's setup.
  words[15] = ((words[15] & 0xffff0000) | (hunt.save[15] & 0xffff)) >>> 0;
  // Never replace a save without keeping a recovery point. Swapping with
  // the previous snapshot also leaves a way to undo that operation.
  try {
    localStorage.setItem(BACKUP,pack(hunt.save));
    localStorage.setItem(SAVE,JSON.stringify(words));
  } catch { return false; }
  return hunt.restore(words);
}
