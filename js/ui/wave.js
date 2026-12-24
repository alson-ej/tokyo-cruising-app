// The sound bar in a speech bubble: the real shape of the recording, filling as it plays.
import * as audio from '../io/audio.js';
import { I } from './icons.js';
const N = 30, made = new WeakMap(), same = (a, b) => a.url === b.url && (a.seg?.[0] ?? 0) === (b.seg?.[0] ?? 0);
// list: the clips it stands for. tag 'span' when the whole bubble is already a button.
export const wave = (list, cls = '', tag = 'button') => list.length ? `<${tag} class="voice ${cls}" ${tag === 'button' ? 'aria-label="Hear it again"' : ''} data-clips="${encodeURIComponent(JSON.stringify(list))}">${I.sound}<span class="wave" aria-hidden="true">${'<i></i>'.repeat(N)}</span><span class="s" aria-hidden="true"></span></${tag}>` : '';
export function wireWaves(root) {
  root.querySelectorAll('.voice[data-clips]').forEach(async el => {
    if (made.has(el)) return; const list = JSON.parse(decodeURIComponent(el.dataset.clips)), w = { list, at: [], total: 0 }; made.set(el, w);
    try {
      const all = await Promise.all(list.map(c => audio.shape(c.url, c.seg))), flat = all.flatMap(x => x.loud);
      for (const x of all) { w.at.push(w.total); w.total += x.sec; }
      const bars = Array.from({ length: N }, (_, i) => { const p = flat.slice(Math.floor(i * flat.length / N), Math.max(Math.floor(i * flat.length / N) + 1, Math.floor((i + 1) * flat.length / N))); return p.reduce((a, b) => a + b, 0) / (p.length || 1); }), top = Math.max(...bars) || 1;
      el.querySelectorAll('.wave i').forEach((b, i) => b.style.setProperty('--h', (bars[i] / top).toFixed(2))); el.querySelector('.s').textContent = `${Math.max(1, Math.round(w.total))}s`;
    } catch { /* no sound file: the bar stays flat */ }
  });
}
let raf = 0;
audio.onPlay((clip, spent) => {
  cancelAnimationFrame(raf); const els = [...document.querySelectorAll('.voice[data-clips]')];
  els.forEach(el => el.querySelectorAll('.on').forEach(b => b.classList.remove('on')));
  const el = clip && els.reverse().find(e => made.get(e)?.list.some(c => same(c, clip))), w = el && made.get(el); if (!w) return;
  const k = w.list.findIndex(c => same(c, clip)), bars = [...el.querySelectorAll('.wave i')];
  const tick = () => { if (!el.isConnected) return; const n = ((w.at[k] || 0) + spent()) / (w.total || 1) * N; bars.forEach((b, i) => b.classList.toggle('on', i < n)); raf = requestAnimationFrame(tick); }; tick();
});
