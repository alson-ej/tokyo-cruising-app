// Runs one part as a comic: grammar note, learn (teach → delayed recall), build sentences,
// listen & answer, then a manga page or real-speed scene. The scene's cast acts out every step.
// Resolves to { results: [{item, firstTry}], complete, sec }.
import { makeQueue } from '../core/queue.js';
import * as audio from '../io/audio.js';
import { answer, showMiss, sayLine } from './speak.js';
import { furi, longest } from './ja.js';
import { lineNote, wire } from './flags.js';
import { romaji, sameSound } from '../core/kana.js';
import { oops, right, newRun, DARU } from './fx.js';
import { I, esc } from './icons.js';
import { key } from '../core/kana.js';
import { clips } from '../io/voice.js';
import { realScene } from '../core/course.js';
import { playScene } from './scene.js';
import { partner, meArt, daruInk, ink, STORY } from './cast.js';
import { fourPanels } from '../core/manga.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const svgc = (s, w = 20) => s.replace('<svg', `<svg width="${w}" height="${w}" fill="currentColor"`);
export const ruby = x => furi(x.ja, x.kj);
export const meaning = x => x.zh ? `<span lang="zh-Hans">${esc(x.zh)}</span>` : `<span class="en">${esc(x.en)}</span><span class="badge" title="No Chinese source yet">EN</span>`;
const size = x => `" style="--n:${longest(x.ja)}`; // sizes the text so its longest chunk fits
const NEXT = 300; // pause between a right answer and the next word
const SFX = ['ザワザワ', 'ドキッ', 'ニコッ', 'キラッ'];

export function runPart(root, part, { outfit = 'a', ref = null, onQuit } = {}) {
  const t0 = Date.now(), results = new Map(); let quit = false, beat = 0, stopKana = () => {};
  const isTrip = ref?.kind === 'trip', placeName = ref?.ear ? 'Say it out loud' : '';
  document.body.classList.add('in-part'); newRun(); window.scrollTo(0, 0);
  for (const m of ['talk', 'calm', 'shock']) new Image().src = `assets/cast/me-${m}.webp`;
  const items = [...part.learn, ...(part.mix || [])];
  audio.warm([...items, ...part.build, ...part.listen.flatMap(h => [h, h.reply])].filter(x => x.type !== 'kana').flatMap(x => clips(x.ja, x.role || 'you').map(c => c.url)));
  root.innerHTML = `<div class="bar"><button class="sq x" aria-label="Leave this part">${svgc(I.x)}</button><div class="meter"><i></i><span>${esc(part.title)}</span></div></div><div class="body" style="flex:1;display:flex;flex-direction:column"></div>`;
  const body = root.querySelector('.body'), meter = root.querySelector('.meter i');
  const total = (part.tip ? 1 : 0) + items.reduce((a, x) => a + (x.type === 'kana' ? (x.isNew ? 3 : 1) : x.isNew ? 2 : 1), 0) + part.build.length + part.listen.length + 1 || 1; let doneSteps = 0;
  const step = () => { doneSteps++; meter.style.transform = `scaleX(${Math.min(1, doneSteps / total)})`; };
  const mark = (item, ok) => { const k = item.id || key(item.ja); if (!results.has(k)) results.set(k, { item, firstTry: ok }); else if (!ok) results.get(k).firstTry = false; };
  // One manga panel: the other person, you, and Daru chiming in. Returns the answer box.
  // trip: staff on the right, you on the left, Daru in a small cut-in. lesson: Daru is the one you talk to.
  // The people stay put from one word to the next; only the bubbles and the answer box change.
  // next: a new situation, so the other person takes a new pose.
  const panel = ({ cool = false, me = 'talk', daru = '', bubbles, note = null, next = false }) => {
    if (next) beat++;
    const who = partner(ref, beat), old = body.querySelector('.drill.steady');
    if (old) {
      const $ = q => old.querySelector(q), put = (img, src) => { if (img && img.getAttribute('src') !== src) img.src = src; };
      old.classList.toggle('cool', cool); put($('.actor'), who.src); put($('.meimg'), `assets/cast/me-${me}.webp`);
      if ($('.cut')) { put($('.cut img'), DARU(outfit, cool ? 'tease' : 'listen')); $('.cut figcaption').textContent = daru; }
      $('.talkcol').innerHTML = (!isTrip && daru ? `<div class="dl">${esc(daru)}</div>` : '') + bubbles;
      const box = document.createElement('div'); box.className = 'ans'; $('.ans').replaceWith(box); // a new box, so a late answer can't write into it
      while (box.nextSibling) box.nextSibling.remove();
      if (note) box.insertAdjacentHTML('afterend', lineNote(note.ja));
      wire(body); return box;
    }
    const cut = isTrip && daru ? `<figure class="cut"><img alt="" src="${DARU(outfit, cool ? 'tease' : 'listen')}"><figcaption>${esc(daru)}</figcaption></figure>` : '';
    const dl = !isTrip && daru ? `<div class="dl">${esc(daru)}</div>` : '';
    body.innerHTML = `<section class="drill steady ${cool ? 'cool' : ''}"><div class="panel"><span class="where">${esc(placeName || who.place)}</span>${cut}
      <div class="talkcol">${dl}${bubbles}</div><img class="actor" alt="" src="${who.src}"><img class="meimg" alt="" src="assets/cast/me-${me}.webp"></div>
      <div class="ans"></div>${note ? lineNote(note.ja) : ''}</section>`;
    wire(body);
    return body.querySelector('.ans');
  };

  return new Promise(resolve => {
    root.querySelector('.x').onclick = () => { quit = true; stopKana(); audio.stop(); onQuit?.(); finish(false); };
    const finish = complete => { document.body.classList.remove('in-part'); resolve({ results: [...results.values()], complete, sec: Math.round((Date.now() - t0) / 1000) }); };
    (async () => {
      try {
        if (part.tip && !quit) await tip(part.tip);
        if (items.length && !quit) await learn(items);
        for (const s of part.build) { if (quit) break; await build(s); }
        for (const h of part.listen) { if (quit) break; await listenStep(h); }
        if (!quit && !part.plain) await reward();
        if (!quit) { await done(); finish(true); }
      } catch (e) { console.error(e); if (!quit) finish(false); }
    })();
  });

  async function tip(t) {
    body.innerHTML = `<section class="tipbox"><div class="tiptop"><img alt="" src="${DARU('a', 'go')}"><b>Daru’s<br>grammar note</b></div><div class="tipin">
      ${t.pattern ? `<div class="pat" lang="ja">${esc(t.pattern)}</div>` : ''}${t.text.map(p => `<p>${esc(p)}</p>`).join('')}
      ${(t.examples || []).map(x => `<button class="exb" data-ja="${esc(x.ja)}">${svgc(I.play, 16)} <span lang="ja">${esc(x.ja)}</span><br><small>${meaning(x)}</small></button>`).join('')}
      <button class="btn wide go">Got it!</button></div></section>`;
    body.querySelectorAll('.exb').forEach(b => b.onclick = () => sayLine(b.dataset.ja));
    if (t.examples?.[0]) sayLine(t.examples[0].ja);
    await new Promise(r => body.querySelector('.go').onclick = r); step();
  }

  async function learn(items) {
    const q = makeQueue(items, null, { mix: !items.some(x => x.type === 'kana' && x.isNew) });
    while (!q.done && !quit) {
      const s = q.now, x = s.item;
      if (x.type === 'kana') { const v = await kana(x, s.mode); if (quit) return; if (s.mode === 'recall') mark(x, v === 'good'); q.answer(v); if (v === 'good') step(); continue; }
      if (s.mode === 'teach') {
        const box = panel({ note: x, daru: 'Listen, then say it with me.', bubbles: `<div class="bub me"><small>You say</small><div class="say ${size(x)}" lang="ja">${ruby(x)}</div><div class="mean">${meaning(x)}</div>${x.ex ? `<div class="ex"><span lang="ja">${esc(x.ex[0])}</span> · <span lang="zh-Hans">${esc(x.ex[1])}</span></div>` : ''}</div>` });
        await sayLine(x.ja); if (quit) return;
        const r = await answer(box, x, { dunno: false });
        if (quit) return;
        if (r.v === 'good') { right(outfit); step(); } else { oops(outfit); await showMiss(box, r, x); await wait(500); }
        q.answer(r.v);
      } else if (s.mode === 'recall') {
        const box = panel({ note: x, cool: true, me: 'calm', daru: 'Your turn. How do you say this?', bubbles: `<div class="bub ask me"><small>In Japanese, please</small><div class="mean big">${meaning(x)}</div></div>` });
        const r = await answer(box, x); if (quit) return;
        mark(x, r.v === 'good');
        const st = body.querySelector('.talkcol');
        st.insertAdjacentHTML('beforeend', `<div class="bub me"><div class="say ${size(x)}" lang="ja">${ruby(x)}</div></div>`);
        if (r.v === 'good') { right(outfit); step(); await wait(150); }
        else { oops(outfit); await showMiss(box, r, x); await wait(400); }
        q.answer(r.v);
      } else {
        const box = panel({ daru: 'One more time, copy me.', bubbles: `<div class="bub me"><small>Say it again</small><div class="say ${size(x)}" lang="ja">${ruby(x)}</div><div class="mean">${meaning(x)}</div></div>` });
        await sayLine(x.ja); if (quit) return;
        const r = await answer(box, x, { dunno: false });
        if (r.v === 'good') right(outfit); else { await showMiss(box, r, x); await wait(400); }
        q.answer(r.v);
      }
      await wait(NEXT);
    }
  }

  // One kana. teach: see it, hear it, say it. recall: type its sound. copy: after a miss, type it with the answer showing.
  function kana(x, mode) {
    const ro = romaji(x.ja), show = mode !== 'recall';
    body.innerHTML = `<section class="drill ${show ? '' : 'cool'}"><div class="panel kp"><span class="where">${show ? 'New sound' : 'From memory'}</span>
      <div class="kbig" lang="ja">${esc(x.ja)}</div><div class="kro">${show ? esc(ro) : '&nbsp;'}</div><button class="btn soft hear" ${show ? '' : 'hidden'}>${svgc(I.play)} Hear it</button><img class="kd" alt="" src="${DARU(outfit, show ? 'go' : 'listen')}"></div>
      <div class="ans">${mode === 'teach' ? '<p class="status">Say it out loud, then go on.</p><button class="btn wide nx1">Next</button>'
        : `<form class="typing"><input inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Type the sound in letters" placeholder="the sound, in letters"><button class="btn">Check</button></form><p class="status" role="status">${mode === 'copy' ? 'Type it once with me.' : 'Which sound is this?'}</p>${mode === 'recall' ? '<button class="link dk">Don’t know</button>' : ''}`}</div></section>`;
    const say = () => sayLine(x.ja, 'kana'), $ = q => body.querySelector(q);
    $('.hear').onclick = say; if (show) say();
    return new Promise(resolve => {
      stopKana = () => resolve('quit');
      if (mode === 'teach') { $('.nx1').onclick = () => resolve('good'); return; }
      const inp = $('input'); let over = false;
      const end = async v => { if (over) return; over = true; inp.disabled = true; $('.kro').textContent = ro;
        if (v === 'good') { audio.sfx('good', .4); $('.panel').classList.add('hit'); await say(); await wait(150); }
        else { audio.sfx('miss', .35); $('.status').textContent = `${x.ja} is “${ro}”.`; await say(); await wait(700); }
        resolve(v); };
      inp.oninput = () => { if (sameSound(inp.value, x.ja)) end('good'); };
      $('form').onsubmit = e => { e.preventDefault(); if (inp.value.trim()) end(sameSound(inp.value, x.ja) ? 'good' : 'miss'); };
      $('.dk')?.addEventListener('click', () => end('dunno'));
      inp.focus();
    });
  }

  async function build(x) {
    let miss = 0;
    while (!quit) {
      const hint = miss === 1 && x.tokens?.length ? `<div class="bub"><small>Hint</small><div class="say s" lang="ja">${esc(x.tokens[0])}…</div></div>` : '';
      const show = miss >= 2 ? `<div class="bub me"><small>Listen, then say it back</small><div class="say s" lang="ja">${ruby(x)}</div></div>` : '';
      const box = panel({ cool: miss > 0, me: miss ? 'shock' : 'talk', daru: miss ? 'Close. Here is a hint.' : 'Put it together in Japanese.', next: !miss, bubbles: `<div class="bub ask me"><small>Make this sentence</small><div class="mean big">${meaning(x)}</div></div>${hint}${show}` });
      if (miss >= 2) await sayLine(x.ja);
      const r = await answer(box, x, { dunno: miss < 2 }); if (quit) return;
      if (r.v === 'good') { mark(x, miss === 0); right(outfit); step(); await wait(NEXT + 150); return; }
      mark(x, false); oops(outfit); miss = r.v === 'dunno' ? 2 : miss + 1;
      if (miss < 2) { box.innerHTML = `<div class="result miss fade"><b>Not quite.</b>${r.heard ? `<div class="small">Heard: <span class="heard" lang="ja">${esc(r.heard)}</span></div>` : ''}<div class="small">Here’s a hint.</div></div>`; await wait(1400); }
    }
  }

  async function listenStep(h) {
    let tries = 0;
    while (!quit) {
      const box = panel({ next: !tries, me: tries ? 'shock' : 'calm', daru: tries ? 'Here are the words. Try again.' : 'Listen to them, then answer.', bubbles: `<div class="bub"><small>${tries ? esc(h.en || '') : 'Listen…'}</small><div class="say s" lang="ja">${tries ? esc(h.ja) : '…？'}</div><button class="link again">${svgc(I.play, 16)} Hear it again</button></div><div class="bub ask me"><small>Answer out loud</small></div>` });
      body.querySelector('.again').onclick = () => sayLine(h.ja, h.role);
      await sayLine(h.ja, h.role); if (quit) return;
      const r = await answer(box, h.reply);
      if (r.v === 'good') { mark(h.reply, tries === 0); right(outfit); step(); await wait(NEXT + 150); return; }
      oops(outfit); tries++; mark(h.reply, false);
      await showMiss(box, r, h.reply); await wait(600);
    }
  }

  // The reward: four manga panels of using it for real, then the real-speed scene if this part has one.
  async function reward() {
    await manga4(); if (quit) return;
    if (part.scene) {
      const sc = realScene(part.scene);
      if (sc) {
        body.innerHTML = `<section class="page"><h2>Real speed · ${esc(sc.title)}</h2><div class="chat"></div><div class="dock2"><button class="btn wide go">Continue</button></div></section>`;
        const stop = playScene(body.querySelector('.chat'), sc);
        await new Promise(r => body.querySelector('.go').onclick = () => { stop(); r(); });
      }
    }
    step();
  }

  async function manga4() {
    const all = [...results.values()], score = all.length ? all.filter(r => r.firstTry).length / all.length : 1;
    const S = STORY[ref?.unit], role = S?.role || 'daru', place = S?.place || 'Study date with Daru';
    const P = fourPanels(part, { place, score });
    if (!P[1].lines.length) return;
    const acts = S?.acts || ['idle', 'happy', 'listen', 'cheer'];
    const her = k => role === 'daru' ? daruInk(outfit, ['idle', 'listen', 'happy', 'cheer'][k]) : ink(role, acts[k % acts.length]);
    const me = k => ink('me', (S?.me || ['walk', 'talk', 'happy', 'happy'])[k] || 'happy');
    // [speaker art, the other figure], speaker always in front.
    const art = [[her(0), me(0)], [me(1), her(1)], [her(2), me(2)], [daruInk(outfit, score >= .6 ? 'cheer' : 'tease'), ink('me', 'happy')]];
    const voice = w => w === 'you' ? 'you' : w === 'daru' || role === 'daru' ? 'daru' : role;
    body.innerHTML = `<section class="page"><h2>Use it for real</h2><div class="strip">${P.map((p, i) => `<div class="pan ${p.who}" data-i="${i}">
        ${p.cap ? `<span class="cap">${esc(p.cap)}</span>` : ''}${p.lines.length ? `<div class="b" lang="ja">${p.lines.map(esc).join('<br>')}</div>` : `<span class="sfx" lang="ja" aria-hidden="true">${SFX[i]}</span>`}
        <img class="f2" alt="" src="${art[i][1]}"><img class="f1" alt="" src="${art[i][0]}"></div>`).join('')}</div>
      <div class="dock2"><button class="btn soft play">${svgc(I.play)} Replay</button><button class="btn go">Continue</button></div></section>`;
    const pans = [...body.querySelectorAll('.pan')]; let skip = false, run = 0;
    const play = async () => {
      const me = ++run; skip = false;
      pans.forEach(p => p.classList.remove('in'));
      for (const [i, p] of P.entries()) {
        if (quit || skip || me !== run) break;
        const el = pans[i]; el.classList.add('in', 'now'); el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        if (p.lines.length) for (const l of p.lines) { if (skip || me !== run) break; await sayLine(l, voice(p.who)); }
        else await wait(900);
        el.classList.remove('now'); await wait(300);
      }
      pans.forEach(p => p.classList.add('in'));
    };
    // Tap the strip to skip ahead: show every panel at once.
    body.querySelector('.strip').onclick = () => { skip = true; audio.stop(); pans.forEach(p => { p.classList.add('in'); p.classList.remove('now'); }); };
    body.querySelector('.play').onclick = () => { audio.stop(); play(); };
    play();
    await new Promise(r => body.querySelector('.go').onclick = () => { skip = true; run++; audio.stop(); r(); });
  }

  async function done() {
    const all = [...results.values()], good = all.filter(r => r.firstTry).length;
    audio.sfx('done', .5); meter.style.transform = 'scaleX(1)';
    root.querySelector('.bar').remove();
    body.innerHTML = `<section class="fin"><h1 lang="ja">やった！</h1><div class="hero-img"><img alt="" src="${DARU(outfit, 'cheer')}"></div>
      <div class="res"><div class="nums"><div><b>${good}</b>first try</div><div><b>${all.length - good}</b>back tomorrow</div><div><b>${Math.max(1, Math.round((Date.now() - t0) / 60000))}</b>min</div></div>
      <button class="btn wide go">Back to Today</button></div></section>`;
    await new Promise(r => body.querySelector('.go').onclick = r);
  }
}
