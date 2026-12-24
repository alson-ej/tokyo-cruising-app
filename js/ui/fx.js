// Moments: Daru pops in with a reaction; Spot on gets a burst of rays and a sound.
import * as audio from '../io/audio.js';
let popT = 0;
export const DARU = (outfit, pose) => `assets/daru/${outfit}/${pose}.webp`;
export function pop(outfit, pose, ms = 1400) {
  document.querySelectorAll('.pop').forEach(e => e.remove());
  const img = Object.assign(new Image(), { src: DARU(outfit, pose), className: 'pop', alt: '' });
  const panel = document.querySelector('.panel.stg'); if (panel) img.style.bottom = `${Math.max(0, innerHeight - panel.getBoundingClientRect().bottom)}px`; // her feet on the edge of the stage
  document.body.append(img); clearTimeout(popT);
  popT = setTimeout(() => { img.classList.add('out'); setTimeout(() => img.remove(), 320); }, ms);
}
export function cheer(outfit = 'a') {
  // One calm stamp on the panel, Daru peeks in, a short tick. Same frame for all three.
  document.querySelectorAll('.stamp').forEach(e => e.remove());
  const host = document.querySelector('.panel') || document.body;
  flash();
  const st = document.createElement('b'); st.className = 'stamp'; st.lang = 'ja'; st.textContent = 'ばっちり'; host.append(st);
  setTimeout(() => st.remove(), 1100);
  audio.sfx('good', .55); pop(outfit, 'cheer'); navigator.vibrate?.(18);
}
// Most right answers: a small tick while the screen moves on. Three in a row gets the full cheer.
let streak = 0;
// Speed lines behind the people, and the mic turns into a tick.
function flash() {
  const b = document.querySelector('.stg .burst'); if (b) { b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  document.querySelector('.ans .mic')?.classList.add('yes');
}
export function right(outfit = 'a') {
  if (++streak % 3 === 0) return cheer(outfit);
  document.querySelectorAll('.tick').forEach(e => e.remove());
  const t = document.createElement('b'); t.className = 'tick'; t.textContent = '✓'; t.setAttribute('aria-hidden', 'true');
  (document.querySelector('.panel') || document.body).append(t); setTimeout(() => t.remove(), 700); flash();
  audio.sfx('tap', .5); navigator.vibrate?.(10);
}
export const newRun = () => { streak = 0; };
export function oops(outfit = 'a') { streak = 0; audio.sfx('miss', .4); pop(outfit, 'miss', 1200); }
export function toast(t, ms = 2600) { const d = document.createElement('div'); d.className = 'toast fade'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), ms); }
