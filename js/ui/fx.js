// Moments: Daru pops in with a reaction; Spot on gets a burst of rays and a sound.
import * as audio from '../io/audio.js';
let popT = 0;
export const DARU = (outfit, pose) => `assets/daru/${outfit}/${pose}.webp`;
export function pop(outfit, pose, ms = 1400) {
  document.querySelectorAll('.pop').forEach(e => e.remove());
  const img = Object.assign(new Image(), { src: DARU(outfit, pose), className: 'pop', alt: '' });
  document.body.append(img); clearTimeout(popT);
  popT = setTimeout(() => { img.classList.add('out'); setTimeout(() => img.remove(), 320); }, ms);
}
export function cheer(outfit = 'a') {
  // One calm stamp on the panel, Daru peeks in, a short tick. Same frame for all three.
  document.querySelectorAll('.stamp').forEach(e => e.remove());
  const host = document.querySelector('.panel') || document.body;
  const st = document.createElement('b'); st.className = 'stamp'; st.lang = 'ja'; st.textContent = 'ばっちり'; host.append(st);
  setTimeout(() => st.remove(), 1100);
  audio.sfx('good', .55); pop(outfit, 'cheer'); navigator.vibrate?.(18);
}
export function oops(outfit = 'a') { audio.sfx('miss', .4); pop(outfit, 'miss', 1200); }
export function toast(t, ms = 2600) { const d = document.createElement('div'); d.className = 'toast fade'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), ms); }
