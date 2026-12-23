// The comic at the end of a chapter: real places, two people who face each other, every line spoken and with its Chinese below.
import * as audio from '../io/audio.js';
import { hash } from '../io/voice.js';
import { I, esc } from './icons.js';
import { tall } from './cast.js';
export const comicClip = (who, text) => `assets/comic/a/${hash(who + text)}.mp3`;
export const bgSrc = n => `assets/comic/bg/${n}.webp`, figSrc = n => `assets/comic/p/${n}.webp`;
// A word with its ending stays on one line (お願いします never splits).
export const ruby = t => esc(t).replace(/[おご]?(?:\{[^}]+\})+[ぁ-ん]{0,9}[。？！]*|[ぁ-ん]{1,9}[。？！]+/g, '<span class="w">$&</span>').replace(/\{([^|}]+)\|([^}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');
const fig = (n, side) => n ? `<span class="cf ${side}" style="--t:${tall(n)}"><img alt="" src="${figSrc(n)}"></span>` : '';
const wait = ms => new Promise(r => setTimeout(r, ms));
const svg = s => s.replace('<svg', '<svg width="20" height="20" fill="currentColor"');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function comicHtml(c) {
  return `<section class="page comic"><h2>${esc(c.title)}</h2><div class="strip">${c.p.map(([bg, her, me, lines, cap, sfx], i) => `
    <div class="pan ${her || me ? 'v' + i % 4 : 'close'}" data-i="${i}"><img class="bg" alt="" src="${bgSrc(bg)}">${cap ? `<span class="cap">${esc(cap)}</span>` : ''}
      <div class="talks">${lines.map(([w, ja, zh], k) => `<button class="tb ${w === 'y' ? 'his' : w === 'a' ? 'pa' : 'their'}" data-l="${k}"><span lang="ja">${ruby(ja)}</span><small lang="zh-Hans">${esc(zh)}</small></button>`).join('')}</div>
      <div class="cast">${fig(me && 'me-' + me, 'lf')}${fig(her, 'rt')}</div>${sfx ? `<span class="csfx" lang="ja" aria-hidden="true">${esc(sfx)}</span>` : ''}</div>`).join('')}</div>
    <p class="dn on">Chinese not checked yet.</p>
    <div class="dock2"><button class="btn soft play">${svg(I.play)} Replay</button><button class="btn go">Continue</button></div></section>`;
}
// Shows the comic and plays it panel by panel. Resolves when the learner continues. Tap a bubble to hear it, the picture to skip ahead.
export function showComic(body, c, { dead = () => false } = {}) {
  body.innerHTML = comicHtml(c);
  audio.warm(c.p.flatMap(p => p[3].map(l => comicClip(l[0], l[1]))));
  const pans = [...body.querySelectorAll('.pan')]; let run = 0;
  const quiet = () => body.querySelectorAll('.now, .on-air').forEach(x => x.classList.remove('now', 'on-air'));
  const showAll = () => { run++; audio.stop(); quiet(); pans.forEach(p => p.classList.add('in')); };
  const say = async (el, k, [w, ja]) => {
    const b = el.querySelectorAll('.tb')[k], f = el.querySelector(w === 'y' ? '.cf.lf' : w === 'a' ? '.none' : '.cf.rt');
    b.classList.add('now', 'said'); f?.classList.add('on-air');
    const ok = await audio.play(comicClip(w, ja)); if (!ok) await wait(500);
    b.classList.remove('now'); f?.classList.remove('on-air'); return ok;
  };
  const play = async () => {
    const me = ++run, off = () => me !== run || dead(); audio.stop(); quiet();
    pans.forEach(p => { p.classList.remove('in'); p.querySelectorAll('.said').forEach(b => b.classList.remove('said')); });
    for (const [i, p] of c.p.entries()) {
      const el = pans[i]; el.classList.add('in', 'live'); el.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
      await wait(i ? 420 : 700); if (off()) break;
      for (const [k, l] of p[3].entries()) { await say(el, k, l); if (off()) break; await wait(260); if (off()) break; }
      el.classList.remove('live'); if (off()) break;
      await wait(240); if (off()) break;
    }
    pans.forEach(p => p.classList.remove('live')); if (me === run) pans.forEach(p => p.classList.add('in'));
  };
  body.querySelector('.strip').onclick = e => {
    showAll(); const b = e.target.closest('.tb'); if (!b) return;
    const el = b.closest('.pan'), k = +b.dataset.l; say(el, k, c.p[+el.dataset.i][3][k]);
  };
  body.querySelector('.play').onclick = play; play();
  return new Promise(r => body.querySelector('.go').onclick = () => { run++; audio.stop(); r(); });
}
