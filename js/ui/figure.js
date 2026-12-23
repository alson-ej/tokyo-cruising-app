// A person on a lesson screen: breathes, moves with their voice, and changes pose with a short cross-fade.
import { tall } from './cast.js';
export const figure = (cls, { src, flip = false }) => `<span class="fig ${cls}"><img alt="" style="--t:${tall(src)}" class="${flip ? 'flip' : ''}" src="${src}"></span>`;
export function setPose(fig, { src, flip = false }) {
  const old = fig?.lastElementChild; if (!old || old.getAttribute('src') === src) return;
  const img = new Image(); img.alt = ''; img.src = src; img.style.setProperty('--t', tall(src)); if (flip) img.className = 'flip'; fig.dataset.want = src;
  const go = () => { if (fig.dataset.want !== src || !fig.isConnected) return; const was = [...fig.children]; img.classList.add('fresh'); fig.append(img); was.forEach(x => x.classList.add('gone')); setTimeout(() => { was.forEach(x => x.remove()); img.classList.remove('fresh'); }, 240); };
  (img.decode ? img.decode() : Promise.resolve()).then(go, go); // swap only once it can be drawn, so nobody blinks out
}
// Someone talks while this promise runs.
export async function talking(fig, p) { fig?.classList.add('on-air'); try { return await p; } finally { fig?.classList.remove('on-air'); } }
export function nod(fig) { if (!fig) return; fig.classList.remove('nod'); void fig.offsetWidth; fig.classList.add('nod'); setTimeout(() => fig.classList.remove('nod'), 600); }
// People stand below the speech bubbles, however long the words are; the panel cuts them off lower down instead of covering a face.
export function standBelow(panel) {
  const talk = panel.querySelector('.talkcol'), fit = () => {
    const h = panel.clientHeight, need = talk.offsetTop + talk.offsetHeight + 14;
    panel.style.setProperty('--top', `${Math.round(Math.min(Math.max(need, h - 440), h - 130))}px`);
  };
  fit(); if (window.ResizeObserver) { const o = new ResizeObserver(() => panel.isConnected ? fit() : o.disconnect()); o.observe(talk); o.observe(panel); }
}
