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
  const r = document.createElement('div'); r.className = 'rays'; r.innerHTML = `<i></i><b lang="ja">${['ばっちり！', 'いいね！', 'すごい！', 'やった！'][Math.random() * 4 | 0]}</b>`; document.body.append(r); setTimeout(() => r.remove(), 950);
  audio.sfx('good', .55); pop(outfit, Math.random() < .5 ? 'cheer' : 'happy'); navigator.vibrate?.(18);
}
export function oops(outfit = 'a') { audio.sfx('miss', .4); pop(outfit, Math.random() < .5 ? 'tease' : 'miss', 1200); }
export function toast(t, ms = 2600) { const d = document.createElement('div'); d.className = 'toast fade'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), ms); }
