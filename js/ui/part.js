// Runs one part as a comic: grammar note, learn (teach → delayed recall), build sentences,
// listen & answer, then a manga page or real-speed scene. The scene's cast acts out every step.
// Resolves to { results: [{item, firstTry}], complete, sec }.
import { makeQueue } from '../core/queue.js';
import * as audio from '../io/audio.js';
import { answer, showMiss, sayLine, resting, replay } from './speak.js';
import { bg, place, placeOf, askPlace } from './places.js';
import { furi, longest } from './ja.js';
import { lineNote, wire } from './flags.js';
import { romaji, sameSound } from '../core/kana.js';
import { oops, right, newRun, DARU } from './fx.js';
import { I, esc } from './icons.js';
import { wave, wireWaves } from './wave.js';
import { key } from '../core/kana.js';
import { clips, askClip, sayClips } from '../io/voice.js';
import { realScene } from '../core/course.js';
import { playStage } from './scene.js';
import { partner, staffPose, mePose, me as mePic } from './cast.js';
import { figure, setPose, standBelow, talking, nod } from './figure.js';
import { comicsFor } from '../core/manga.js';
import { showComic, bgSrc, ruby as marked } from './comic.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const svgc = (s, w = 20) => s.replace('<svg', `<svg width="${w}" height="${w}" fill="currentColor"`);
export const ruby = x => furi(x.ja, x.kj);
export const meaning = x => x.zh ? `<span lang="zh-Hans">${esc(x.zh)}</span>` : `<span class="en">${esc(x.en)}</span><span class="badge" title="No Chinese source yet">EN</span>`;
const size = x => `" style="--n:${longest(x.ja)}`; // sizes the text so its longest chunk fits
const NEXT = 300; // pause between a right answer and the next word

export function runPart(root, part, { outfit = 'a', ref = null, onQuit } = {}) {
  const t0 = Date.now(), results = new Map(); let quit = false, stopKana = () => {};
  const isTrip = ref?.kind === 'trip' || !!part.ask; let placeName = '', spot = placeOf(ref); new Image().src = place(spot);
  document.body.classList.add('in-part'); newRun(); window.scrollTo(0, 0);
  let role = part.ask?.[0]?.role || partner(ref).role; const comics = part.plain ? [] : comicsFor(part);
  for (const m of ['speak', 'stand', 'listen', 'glad', 'think']) new Image().src = mePic(m).src;
  for (const r of new Set([role, ...(part.ask || []).map(q => q.role)])) for (const m of ['stand', 'speak', 'glad', 'hear', 'miss']) new Image().src = staffPose(r, m).src;
  for (const b of new Set(comics.flatMap(c => c.p.map(p => p[0])))) new Image().src = bgSrc(b);
  const items = [...part.learn, ...(part.mix || [])];
  audio.warm([...items, ...part.build, ...part.listen.flatMap(h => [h, h.reply])].filter(x => x.type !== 'kana').flatMap(x => clips(x.ja, x.role || 'you').map(c => c.url)));
  if (part.ask) audio.warm(part.ask.flatMap(q => [askClip(q), ...sayClips(q.answers[0])]).map(c => c.url));
  root.innerHTML = `<div class="bar"><button class="sq x" aria-label="Leave this part">${svgc(I.x)}</button><div class="meter"><i></i><span>${esc(part.title)}</span></div></div><div class="body" style="flex:1;display:flex;flex-direction:column"></div>`;
  const body = root.querySelector('.body'), meter = root.querySelector('.meter i');
  const total = (part.tip ? 1 : 0) + items.reduce((a, x) => a + (x.type === 'kana' ? (x.isNew ? 3 : 1) : x.isNew ? 2 : 1), 0) + part.build.length + part.listen.length + (part.ask?.length || 0) + 1 || 1; let doneSteps = 0;
  const step = () => { doneSteps++; meter.style.transform = `scaleX(${Math.min(1, doneSteps / total)})`; };
  const mark = (item, ok) => { const k = item.id || key(item.ja); if (!results.has(k)) results.set(k, { item, firstTry: ok }); else if (!ok) results.get(k).firstTry = false; };
  // One manga panel: the other person, you, and Daru chiming in. Returns the answer box.
  // trip: staff on the right, you on the left, Daru in a small cut-in. lesson: Daru is the one you talk to.
  // The people stay put from one word to the next; only the bubbles and the answer box change.
  // me and her: his pose and the other person's (see cast.js).
  const panel = ({ cool = false, me = 'speak', her = 'stand', daru = '', bubbles, note = null }) => {
    const old = body.querySelector('.drill.steady');
    if (old) {
      const $ = q => old.querySelector(q);
      old.classList.toggle('cool', cool); pose(me, her);
      if ($('.cut')) { $('.cut img').src = DARU(outfit, cool ? 'tease' : 'listen'); $('.cut figcaption').textContent = daru; }
      $('.talkcol').innerHTML = (!isTrip && daru ? `<div class="dl">${esc(daru)}</div>` : '') + bubbles;
      const box = document.createElement('div'); box.className = 'ans'; box.innerHTML = resting(); $('.ans').replaceWith(box); // a new box, so a late answer can't write into it
      while (box.nextSibling) box.nextSibling.remove();
      if (note) box.insertAdjacentHTML('afterend', lineNote(note.ja));
      wire(body); wireWaves(body); return box;
    }
    const cut = isTrip && daru ? `<figure class="cut"><img alt="" src="${DARU(outfit, cool ? 'tease' : 'listen')}"><figcaption>${esc(daru)}</figcaption></figure>` : '';
    const dl = !isTrip && daru ? `<div class="dl">${esc(daru)}</div>` : '';
    body.innerHTML = `<section class="drill steady ${cool ? 'cool' : ''}"><div class="panel stg">${bg(spot)}<div class="burst"></div>${cut}
      <div class="talkcol">${dl}${bubbles}</div>${figure('actor', staffPose(role, her))}${figure('meimg', mePic(me))}</div>
      <div class="ans">${resting()}</div>${note ? lineNote(note.ja) : ''}</section>`;
    wire(body); wireWaves(body); standBelow(body.querySelector('.panel'));
    return body.querySelector('.ans');
  };

  const him = () => body.querySelector('.meimg'), them = () => body.querySelector('.actor');
  function pose(me, her) { if (me) setPose(him(), mePic(me)); if (her) setPose(them(), staffPose(role, her)); }
  // He says it out loud, and the other person takes it in.
  const heSays = (ja, ...a) => { pose(mePose(ja), 'hear'); return talking(him(), sayLine(ja, ...a)); };
  const again = x => { const b = body.querySelector('.voice.mine'); if (b) b.onclick = () => replay(() => heSays(x.ja)); };
  const wellSaid = ja => { pose(ja ? mePose(ja) : 'glad', 'glad'); nod(them()); };
  const missed = () => pose(isTrip ? 'listen' : 'scratch', 'miss');

  return new Promise(resolve => {
    root.querySelector('.x').onclick = () => { quit = true; stopKana(); audio.stop(); onQuit?.(); finish(false); };
    const finish = complete => { resolve({ results: [...results.values()], complete, sec: Math.round((Date.now() - t0) / 1000) }); };
    (async () => {
      try {
        if (part.tip && !quit) await tip(part.tip);
        if (items.length && !quit) await learn(items);
        for (const s of part.build) { if (quit) break; await build(s); }
        for (const h of part.listen) { if (quit) break; await listenStep(h); }
        for (const q of part.ask || []) { if (quit) break; await askStep(q); }
        if (!quit && !part.plain) await reward();
        if (!quit) { await done(); finish(true); }
      } catch (e) { console.error(e); if (!quit) finish(false); }
    })();
  });

  async function tip(t) {
    body.innerHTML = `<section class="tipbox"><div class="tiptop">${bg(spot)}<img alt="" src="${DARU('a', 'go')}"><b>Daru’s<br>grammar note</b></div><div class="tipin">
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
        const box = panel({ note: x, me: mePose(x.ja), her: 'hear', daru: 'Listen, then say it with me.', bubbles: `<div class="bub me"><small>You say</small><div class="say ${size(x)}" lang="ja">${ruby(x)}</div><div class="mean">${meaning(x)}</div>${wave(clips(x.ja), 'mine')}${x.ex ? `<div class="ex"><span lang="ja">${esc(x.ex[0])}</span> · <span lang="zh-Hans">${esc(x.ex[1])}</span></div>` : ''}</div>` });
        await heSays(x.ja); if (quit) return; again(x);
        const r = await answer(box, x, { dunno: false });
        if (quit) return;
        if (r.v === 'good') { right(outfit); wellSaid(); step(); } else { oops(outfit); missed(); await showMiss(box, r, x); await wait(500); }
        q.answer(r.v);
      } else if (s.mode === 'recall') {
        const box = panel({ note: x, cool: true, me: isTrip ? 'stand' : 'think', her: 'hear', daru: 'Your turn. How do you say this?', bubbles: `<div class="bub ask me"><small>In Japanese, please</small><div class="mean big">${meaning(x)}</div></div>` });
        const r = await answer(box, x); if (quit) return;
        mark(x, r.v === 'good');
        const st = body.querySelector('.talkcol');
        st.insertAdjacentHTML('beforeend', `<div class="bub me"><div class="say ${size(x)}" lang="ja">${ruby(x)}</div></div>`);
        if (r.v === 'good') { right(outfit); wellSaid(x.ja); step(); await wait(150); }
        else { oops(outfit); missed(); await showMiss(box, r, x); await wait(400); }
        q.answer(r.v);
      } else {
        const box = panel({ me: mePose(x.ja), her: 'hear', daru: 'One more time, copy me.', bubbles: `<div class="bub me"><small>Say it again</small><div class="say ${size(x)}" lang="ja">${ruby(x)}</div><div class="mean">${meaning(x)}</div>${wave(clips(x.ja), 'mine')}</div>` });
        await heSays(x.ja); if (quit) return; again(x);
        const r = await answer(box, x, { dunno: false }); if (quit) return;
        if (r.v === 'good') { right(outfit); wellSaid(); } else { await showMiss(box, r, x); await wait(400); }
        q.answer(r.v);
      }
      await wait(NEXT);
    }
  }

  // One kana. teach: see it, hear it, say it. recall: type its sound. copy: after a miss, type it with the answer showing.
  function kana(x, mode) {
    const ro = romaji(x.ja), show = mode !== 'recall';
    body.innerHTML = `<section class="drill ${show ? '' : 'cool'}"><div class="panel stg kp">${bg(spot)}<div class="burst"></div>
      <div class="ktile"><span class="where">${show ? 'New sound' : 'From memory'}</span><div class="kbig" lang="ja">${esc(x.ja)}</div><div class="kro">${show ? esc(ro) : '&nbsp;'}</div><button class="btn soft hear" ${show ? '' : 'hidden'}>${svgc(I.play)} Hear it</button></div><img class="kd" alt="" src="${DARU(outfit, show ? 'happy' : 'listen')}"></div>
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
      const box = panel({ cool: miss > 0, me: isTrip ? 'stand' : 'think', her: 'hear', daru: miss ? 'Close. Here is a hint.' : 'Put it together in Japanese.', bubbles: `<div class="bub ask me"><small>Make this sentence</small><div class="mean big">${meaning(x)}</div></div>${hint}${show}` });
      if (miss >= 2) await heSays(x.ja);
      const r = await answer(box, x, { dunno: miss < 2 }); if (quit) return;
      if (r.v === 'good') { mark(x, miss === 0); right(outfit); wellSaid(x.ja); step(); await wait(NEXT + 150); return; }
      mark(x, false); oops(outfit); missed(); miss = r.v === 'dunno' ? 2 : miss + 1;
      if (miss < 2) { box.innerHTML = `<div class="result miss fade"><b>Not quite.</b>${r.heard ? `<div class="small">Heard: <span class="heard" lang="ja">${esc(r.heard)}</span></div>` : ''}<div class="small">Here’s a hint.</div></div>`; await wait(1400); }
    }
  }

  async function listenStep(h) {
    let tries = 0;
    while (!quit) {
      const box = panel({ me: 'listen', her: 'speak', daru: tries ? 'Here are the words. Try again.' : 'Listen to them, then answer.', bubbles: `<div class="bub"><small>${tries ? esc(h.en || '') : 'Listen…'}</small><div class="say s" lang="ja">${tries ? esc(h.ja) : '…？'}</div>${wave(clips(h.ja, h.role), 'again')}</div><div class="bub ask me"><small>Answer out loud</small></div>` });
      const ask = () => { pose('listen', 'speak'); return talking(them(), sayLine(h.ja, h.role)); };
      await ask(); if (quit) return; pose('stand', 'hear');
      const b = body.querySelector('.again'); if (b) b.onclick = () => replay(ask);
      const r = await answer(box, h.reply); if (quit) return;
      if (r.v === 'good') { mark(h.reply, tries === 0); right(outfit); wellSaid(h.reply.ja); step(); await wait(NEXT + 150); return; }
      oops(outfit); missed(); tries++; mark(h.reply, false);
      await showMiss(box, r, h.reply); await wait(600);
    }
  }

  // A staff question out of nowhere: sound only. A miss shows the words and asks again; a second miss shows an answer and moves on.
  async function askStep(q) {
    if (role !== q.role || placeName !== q.place) body.innerHTML = ''; // someone else, somewhere else
    role = q.role; placeName = q.place; spot = askPlace(q); let tries = 0, clean = true, r;
    const daru = t => role === 'daru' ? '' : t;
    const words = `<div class="say s" lang="ja">${marked(q.q)}</div><div class="mean"><span lang="zh-Hans">${esc(q.zh)}</span></div>`;
    const ask = () => { pose('listen', 'speak'); return talking(them(), audio.sequence([askClip(q)])); };
    while (!quit) {
      const box = panel({ me: 'listen', her: 'speak', daru: daru(tries ? 'Now with the words.' : 'Just listen. What do they want?'), bubbles: `<div class="bub"><small>${tries ? 'They asked' : 'Listen…'}</small>${tries ? words : '<div class="say s" lang="ja">…？</div>'}${wave([askClip(q)], 'again')}</div><div class="bub ask me"><small>Answer out loud</small></div>` });
      await ask(); if (quit) return; pose('stand', 'hear');
      const b = body.querySelector('.again'); if (b) b.onclick = () => replay(ask);
      r = await answer(box, q.reply); if (quit) return;
      if (r.v === 'good') { right(outfit); wellSaid((r.to || q.reply).ja); break; }
      clean = false; oops(outfit); missed(); if (++tries > 1) break;
      box.innerHTML = `<div class="result miss fade"><b>${r.v === 'dunno' ? 'Okay, here are the words.' : 'That doesn’t answer it.'}</b>${r.heard ? `<div class="small">Heard: <span class="heard" lang="ja">${esc(r.heard)}</span></div>` : ''}</div>`; await wait(900); if (quit) return;
    }
    if (quit) return;
    mark({ id: q.id, ask: q.ask }, clean); step();
    const ok = r.v === 'good', a = (ok && q.answers.find(x => x.show === r.to?.show)) || q.answers[0], more = q.answers.filter(x => x !== a).slice(0, 3); // your own answer, if it was a full one
    const box = panel({ me: ok ? 'glad' : 'listen', her: ok ? 'glad' : 'hear', daru: daru(ok ? 'They got it!' : 'Say this next time.'), bubbles: `<div class="bub"><small>They asked</small>${words}</div><div class="bub me"><small>${ok ? 'A good answer' : 'You can say'}</small><div class="say s" lang="ja">${marked(a.show)}</div></div>` });
    box.innerHTML = `${more.length ? `<div class="also"><small>These work too</small>${more.map(x => `<span lang="ja">${marked(x.show)}</span>`).join('')}</div>` : ''}<p class="cn">Chinese not checked yet.</p><div class="after"><button class="k hear"><i>${I.sound}</i>Hear it</button><button class="btn go">Next</button></div>`;
    box.querySelector('.hear').onclick = () => audio.sequence(sayClips(a));
    window.scrollTo(0, document.documentElement.scrollHeight); // on a short phone the answer would sit under the sheet
    const next = new Promise(res => { box.querySelector('.go').onclick = res; });
    if (!ok) audio.sequence(sayClips(a));
    await next; audio.stop();
  }

  // The reward: the chapter's comic when its phrases are done, then the real-speed scene if this part has one.
  async function reward() {
    for (const c of comics) { await showComic(body, c, { dead: () => quit }); if (quit) return; }
    if (part.scene) {
      const sc = realScene(part.scene);
      if (sc) {
        body.innerHTML = `<section class="drill"><div class="stagebox"></div><div class="dock2 flat"><button class="btn wide go">Continue</button></div></section>`;
        const stop = playStage(body.querySelector('.stagebox'), sc);
        await new Promise(r => body.querySelector('.go').onclick = () => { stop(); r(); });
      }
    }
    step();
  }

  async function done() {
    const all = [...results.values()], good = all.filter(r => r.firstTry).length;
    audio.sfx('done', .5); meter.style.transform = 'scaleX(1)';
    root.querySelector('.bar').remove();
    body.innerHTML = `<section class="fin"><h1 lang="ja">やった！</h1><div class="hero-img"><img alt="" src="${DARU(outfit, 'cheer')}"></div>
      <div class="res"><div class="nums"><div><b>${good}</b>first try</div><div><b>${all.length - good}</b>${part.ask ? 'to ask again' : 'back tomorrow'}</div><div><b>${Math.max(1, Math.round((Date.now() - t0) / 60000))}</b>min</div></div>
      <button class="btn wide go">Back to Today</button></div></section>`;
    await new Promise(r => body.querySelector('.go').onclick = r);
  }
}
