// Runs one part as a comic: grammar note, learn (teach → delayed recall), build sentences,
// listen & answer, then a manga page or real-speed scene. The scene's cast acts out every step.
// Resolves to { results: [{item, firstTry}], complete, sec }.
import { makeQueue } from '../core/queue.js';
import * as audio from '../io/audio.js';
import { answer, showMiss, sayLine } from './speak.js';
import { cheer, oops, pop, DARU } from './fx.js';
import { I, esc } from './icons.js';
import { key } from '../core/kana.js';
import { realScene } from '../core/course.js';
import { playScene } from './scene.js';
import { partner, meArt, daruInk, ink } from './cast.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const svgc = (s, w = 20) => s.replace('<svg', `<svg width="${w}" height="${w}" fill="currentColor"`);
export const ruby = x => x.kj && /[一-龯]/.test(x.kj) && !x.ja.includes(' ') && x.ja.length <= 12 ? `<ruby>${esc(x.kj)}<rt>${esc(x.ja)}</rt></ruby>` : esc(x.kj && /[一-龯]/.test(x.kj) ? x.kj : x.ja);
export const meaning = x => x.zh ? `<span lang="zh-Hans">${esc(x.zh)}</span>` : `<span class="en">${esc(x.en)}</span><span class="badge" title="No human Chinese source yet">EN</span>`;
const size = x => (x.kj || x.ja).length > 9 ? 's' : '';
const SFX = ['ドキッ', 'ワクワク', 'ジーッ', 'ニコッ', 'キラッ', 'ドン！'];

export function runPart(root, part, { outfit = 'a', ref = null, onQuit } = {}) {
  const t0 = Date.now(), results = new Map(); let quit = false, beat = 0;
  const isTrip = ref?.kind === 'trip';
  document.body.classList.add('in-part');
  root.innerHTML = `<div class="bar"><button class="sq x" aria-label="Leave this part">${svgc(I.x)}</button><div class="meter"><i></i><span>${esc(part.title)}</span></div></div><div class="body" style="flex:1;display:flex;flex-direction:column"></div>`;
  const body = root.querySelector('.body'), meter = root.querySelector('.meter i');
  const total = (part.tip ? 1 : 0) + part.learn.length * 3 + part.build.length + part.listen.length + 1 || 1; let doneSteps = 0;
  const step = () => { doneSteps++; meter.style.width = Math.min(100, doneSteps / total * 100) + '%'; };
  const mark = (item, ok) => { const k = item.id || key(item.ja); if (!results.has(k)) results.set(k, { item, firstTry: ok }); else if (!ok) results.get(k).firstTry = false; };
  // One comic panel: who's in it, what the bubbles say. Returns the answer box.
  const panel = ({ cool = false, actor, side, bubbles }) => {
    const who = partner(ref, beat++);
    body.innerHTML = `<section class="drill ${cool ? 'cool' : ''}"><span class="place">${esc(who.place)}</span>
      <div class="stage">${bubbles}<img class="actor" alt="" src="${actor || who.src}">${side ? `<img class="side" alt="" src="${side}">` : ''}</div>
      <div class="ans"></div></section>`;
    return body.querySelector('.ans');
  };
  const daruSide = p => isTrip ? DARU(outfit, p) : null;

  return new Promise(resolve => {
    root.querySelector('.x').onclick = () => { quit = true; audio.stop(); onQuit?.(); finish(false); };
    const finish = complete => { document.body.classList.remove('in-part'); resolve({ results: [...results.values()], complete, sec: Math.round((Date.now() - t0) / 1000) }); };
    (async () => {
      try {
        if (part.tip && !quit) await tip(part.tip);
        if (part.learn.length && !quit) await learn(part.learn);
        for (const s of part.build) { if (quit) break; await build(s); }
        for (const h of part.listen) { if (quit) break; await listenStep(h); }
        if (!quit) await reward();
        if (!quit) { await done(); finish(true); }
      } catch (e) { console.error(e); if (!quit) finish(false); }
    })();
  });

  async function tip(t) {
    body.innerHTML = `<section class="tipbox"><div class="tiptop"><img alt="" src="${DARU('a', 'go')}"><b>Daru’s<br>grammar note</b></div><div class="tipin">
      ${t.pattern ? `<div class="pat" lang="ja">${esc(t.pattern)}</div>` : ''}${t.text.map(p => `<p>${esc(p)}</p>`).join('')}
      ${t.examples.map(x => `<button class="exb" data-ja="${esc(x.ja)}">${svgc(I.play, 16)} <span lang="ja">${esc(x.ja)}</span><br><small>${meaning(x)}</small></button>`).join('')}
      <button class="btn wide go">Got it!</button></div></section>`;
    body.querySelectorAll('.exb').forEach(b => b.onclick = () => sayLine(b.dataset.ja));
    if (t.examples[0]) sayLine(t.examples[0].ja);
    await new Promise(r => body.querySelector('.go').onclick = r); step();
  }

  async function learn(items) {
    const q = makeQueue(items);
    while (!q.done && !quit) {
      const s = q.now, x = s.item;
      if (s.mode === 'teach') {
        const box = panel({ side: daruSide('listen'), bubbles: `<div class="bub me"><small>${isTrip ? 'You say' : 'Daru: say it with me'}</small><div class="say ${size(x)}" lang="ja">${ruby(x)}</div><div class="mean">${meaning(x)}</div>${x.ex ? `<div class="ex"><span lang="ja">${esc(x.ex[0])}</span> · <span lang="zh-Hans">${esc(x.ex[1])}</span></div>` : ''}</div>` });
        await sayLine(x.ja); if (quit) return;
        const r = await answer(box, x, { dunno: false });
        if (r.v === 'good') { cheer(outfit); step(); } else { oops(outfit); await showMiss(box, r, x); await wait(500); }
        q.answer(r.v);
      } else if (s.mode === 'recall') {
        const box = panel({ cool: true, side: daruSide('tease'), bubbles: `<div class="bub ask"><small>${isTrip ? 'Your turn — what do you say?' : 'Daru: how do you say…'}</small><div class="mean big">${meaning(x)}</div></div>` });
        const r = await answer(box, x); if (quit) return;
        mark(x, r.v === 'good');
        const st = body.querySelector('.stage');
        st.insertAdjacentHTML('beforeend', `<div class="bub me"><div class="say ${size(x)}" lang="ja">${ruby(x)}</div></div>`);
        if (r.v === 'good') { cheer(outfit); sayLine(x.ja); step(); await wait(1000); }
        else { oops(outfit); await showMiss(box, r, x); await wait(400); }
        q.answer(r.v);
      } else {
        const box = panel({ actor: DARU(outfit, 'tease'), bubbles: `<div class="bub"><small>Daru: listen, then copy me</small><div class="say ${size(x)}" lang="ja">${ruby(x)}</div><div class="mean">${meaning(x)}</div></div>` });
        await sayLine(x.ja); if (quit) return;
        const r = await answer(box, x, { dunno: false });
        if (r.v === 'good') { pop(outfit, 'happy', 900); audio.sfx('tap', .4); } else { await showMiss(box, r, x); await wait(400); }
        q.answer(r.v);
      }
      await wait(150);
    }
  }

  async function build(x) {
    let miss = 0;
    while (!quit) {
      const hint = miss === 1 && x.tokens?.length ? `<div class="bub"><small>Hint</small><div class="say s" lang="ja">${esc(x.tokens[0])}…</div></div>` : '';
      const show = miss >= 2 ? `<div class="bub me"><small>Listen, then say it back</small><div class="say s" lang="ja">${ruby(x)}</div></div>` : '';
      const box = panel({ cool: miss > 0, actor: DARU('a', miss ? 'listen' : 'idle'), bubbles: `<div class="bub ask"><small>Daru: make this sentence</small><div class="mean big">${meaning(x)}</div></div>${hint}${show}` });
      if (miss >= 2) await sayLine(x.ja);
      const r = await answer(box, x, { dunno: miss < 2 }); if (quit) return;
      if (r.v === 'good') { mark(x, miss === 0); cheer(outfit); sayLine(x.ja); step(); await wait(1100); return; }
      mark(x, false); oops(outfit); miss = r.v === 'dunno' ? 2 : miss + 1;
      if (miss < 2) { box.innerHTML = `<div class="result miss fade"><b>Not quite.</b>${r.heard ? `<div class="small">Heard: <span class="heard" lang="ja">${esc(r.heard)}</span></div>` : ''}<div class="small">Here’s a hint.</div></div>`; await wait(1400); }
    }
  }

  async function listenStep(h) {
    let tries = 0;
    while (!quit) {
      const box = panel({ side: DARU(outfit, 'listen'), bubbles: `<div class="bub"><small>${tries ? esc(h.en || '') : 'Listen…'}</small><div class="say s" lang="ja">${tries ? esc(h.ja) : '…？'}</div><button class="link again">${svgc(I.play, 16)} Hear it again</button></div><div class="bub ask me"><small>Answer out loud</small></div>` });
      body.querySelector('.again').onclick = () => sayLine(h.ja, h.role);
      await sayLine(h.ja, h.role); if (quit) return;
      const r = await answer(box, h.reply);
      if (r.v === 'good') { mark(h.reply, tries === 0); cheer(outfit); step(); await wait(900); return; }
      oops(outfit); tries++; mark(h.reply, false);
      await showMiss(box, r, h.reply); await wait(600);
    }
  }

  // The reward: a manga page. Lessons have their own story; trip parts are drawn from what you just said.
  async function reward() {
    if (part.scene) {
      const sc = realScene(part.scene);
      if (sc) {
        body.innerHTML = `<section class="page"><h2>Real speed · ${esc(sc.title)}</h2><div class="chat"></div><button class="btn wide go">Done</button></section>`;
        const stop = playScene(body.querySelector('.chat'), sc);
        await new Promise(r => body.querySelector('.go').onclick = () => { stop(); r(); }); step(); return;
      }
    }
    const S = ref && partner(ref, 0), role = S?.role;
    let lines = part.manga;
    if (!lines) {
      lines = [];
      part.learn.forEach((x, i) => { lines.push({ who: 'you', ja: x.ja }); const h = part.listen[i]; if (h) lines.push({ who: role, ja: h.ja }); });
    }
    if (!lines.length) return;
    const art = (l, i) => l.who === 'you' ? meArt(ref, i, true) : role && role !== 'daru' && l.who !== 'daru' ? ink(role, (partner(ref, i).ink.match(/-(\w+)\.webp$/) || [])[1] || 'talk') : daruInk(outfit, ['happy', 'tease', 'idle', 'listen', 'cheer'][i % 5]);
    body.innerHTML = `<section class="page"><h2>Your manga page</h2>${lines.map((l, i) => `<div class="pan ${l.who === 'you' ? 'you' : ''}" data-i="${i}"><div class="b" lang="ja">${esc(l.ja)}</div><img alt="" src="${art(l, i)}">${l.who === 'you' ? `<img class="p2" alt="" src="${i % 2 && role && role !== 'daru' ? daruInk(outfit, ['happy', 'tease', 'cheer'][i % 3]) : art({ who: role || 'daru' }, i + 1)}">` : ''}<span class="sfx" lang="ja" aria-hidden="true">${SFX[i % SFX.length]}</span></div>`).join('')}
      <div class="row"><button class="btn soft play">${svgc(I.play)} Play</button><button class="btn go">Done</button></div></section>`;
    const play = async () => { for (const [i, l] of lines.entries()) { if (quit) return; const b = body.querySelector(`[data-i="${i}"] .b`); b?.classList.add('on'); b?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); await sayLine(l.ja, l.who === 'you' ? 'you' : l.who === 'daru' || !role || role === 'daru' ? 'daru' : role); b?.classList.remove('on'); await wait(250); } };
    body.querySelector('.play').onclick = play; play();
    await new Promise(r => body.querySelector('.go').onclick = () => { audio.stop(); r(); }); step();
  }

  async function done() {
    const all = [...results.values()], good = all.filter(r => r.firstTry).length;
    audio.sfx('done', .5); meter.style.width = '100%';
    root.querySelector('.bar').remove();
    body.innerHTML = `<section class="fin"><h1 lang="ja">やった！</h1><div class="hero-img"><img alt="" src="${DARU(outfit, 'cheer')}"></div>
      <div class="res"><div class="nums"><div><b>${good}</b>first try</div><div><b>${all.length - good}</b>back tomorrow</div><div><b>${Math.max(1, Math.round((Date.now() - t0) / 60000))}</b>min</div></div>
      <button class="btn wide go">Back to Today</button></div></section>`;
    await new Promise(r => body.querySelector('.go').onclick = r);
  }
}
