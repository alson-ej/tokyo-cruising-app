// Runs one part: grammar note, learn (teach → delayed recall), build sentences, listen & answer, manga reward.
// Resolves to { results: [{item, firstTry}], complete, sec }.
import { makeQueue } from '../core/queue.js';
import * as audio from '../io/audio.js';
import { answer, showMiss, sayLine } from './speak.js';
import { cheer, oops, pop, DARU } from './fx.js';
import { I, esc } from './icons.js';
import { key } from '../core/kana.js';
import { realScene } from '../core/course.js';
import { playScene } from './scene.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const ROLE_ART = { konbini: 'konbini', station: 'station', cafe: 'cafe', hotel: 'hotel', daru: null };
// Kanji with kana above, when the item has kanji.
export const ruby = x => x.kj && /[一-龯]/.test(x.kj) && !x.ja.includes(' ') && x.ja.length <= 12 ? `<ruby>${esc(x.kj)}<rt>${esc(x.ja)}</rt></ruby>` : esc(x.kj && /[一-龯]/.test(x.kj) ? x.kj : x.ja);
export const meaning = x => x.zh ? `<span lang="zh-Hans">${esc(x.zh)}</span>` : `<span class="en">${esc(x.en)}</span><span class="badge" title="No human Chinese source yet">EN</span>`;

export function runPart(root, part, { outfit = 'a', onQuit } = {}) {
  const t0 = Date.now(), results = new Map(); let quit = false;
  document.body.classList.add('in-part');
  root.innerHTML = `<section class="stage"><div class="top"><button class="x" aria-label="Leave this part">${I.x}</button><span class="kicker">${esc(part.sub || '')}</span></div>
    <h1>${esc(part.title)}</h1><div class="meter" aria-hidden="true"><i></i></div><img class="daru" alt="" src="${DARU(outfit, 'idle')}"></section>
    <section class="sheet"><div class="card" aria-live="polite"></div></section>`;
  const card = root.querySelector('.card'), meter = root.querySelector('.meter i'), daru = root.querySelector('.stage .daru');
  const mood = p => { daru.src = DARU(outfit, p); };
  const total = (part.tip ? 1 : 0) + part.learn.length * 3 + part.build.length + part.listen.length + (part.manga || part.scene ? 1 : 0) || 1; let doneSteps = 0;
  const step = () => { doneSteps++; meter.style.width = Math.min(100, doneSteps / total * 100) + '%'; };
  const mark = (item, ok) => { const k = item.id || key(item.ja); if (!results.has(k)) results.set(k, { item, firstTry: ok }); else if (!ok) results.get(k).firstTry = false; };

  return new Promise(resolve => {
    root.querySelector('.x').onclick = () => { quit = true; audio.stop(); onQuit?.(); finish(false); };
    const finish = complete => { document.body.classList.remove('in-part'); resolve({ results: [...results.values()], complete, sec: Math.round((Date.now() - t0) / 1000) }); };
    (async () => {
      try {
        if (part.tip && !quit) await tip(part.tip);
        if (part.learn.length && !quit) await learn(part.learn);
        for (const s of part.build) { if (quit) break; await build(s); }
        for (const h of part.listen) { if (quit) break; await listenStep(h); }
        if (!quit && part.manga) await manga(part.manga);
        if (!quit && part.scene) await sceneReward(part.scene);
        if (!quit) { await done(); finish(true); }
      } catch (e) { console.error(e); if (!quit) finish(false); }
    })();
  });

  async function tip(t) {
    mood('listen');
    card.innerHTML = `<p class="ask">New pattern</p><div class="big s" lang="ja">${esc(t.pattern || '')}</div>
      ${t.text.map(p => `<p style="text-align:left;margin:.25rem 0">${esc(p)}</p>`).join('')}
      ${t.examples.map(x => `<button class="ex" data-ja="${esc(x.ja)}">${I.play.replace('<svg', '<svg width="16" height="16" fill="currentColor"')} <span lang="ja">${esc(x.ja)}</span><br><small>${meaning(x)}</small></button>`).join('')}
      <button class="btn wide go">Got it</button>`;
    card.querySelectorAll('.ex').forEach(b => b.onclick = () => sayLine(b.dataset.ja));
    if (t.examples[0]) sayLine(t.examples[0].ja);
    await new Promise(r => card.querySelector('.go').onclick = r); step();
  }

  async function learn(items) {
    const q = makeQueue(items);
    while (!q.done && !quit) {
      const s = q.now, x = s.item;
      if (s.mode === 'teach') {
        mood('listen');
        card.innerHTML = `<p class="ask">New · listen, then say it</p><div class="big" lang="ja">${ruby(x)}</div><div class="mean">${meaning(x)}</div>${x.ex ? `<div class="ex"><span lang="ja">${esc(x.ex[0])}</span><br><span lang="zh-Hans">${esc(x.ex[1])}</span> <small>Tatoeba</small></div>` : ''}<div class="ans"></div>`;
        await sayLine(x.ja); if (quit) return;
        const r = await answer(card.querySelector('.ans'), x, { dunno: false });
        if (r.v === 'good') { cheer(outfit); step(); } else { oops(outfit); await showMiss(card.querySelector('.ans'), r, x); await wait(500); }
        q.answer(r.v);
      } else if (s.mode === 'recall') {
        mood('idle');
        card.innerHTML = `<p class="ask">Say it in Japanese</p><div class="big s mean">${meaning(x)}</div><div class="ans"></div>`;
        const r = await answer(card.querySelector('.ans'), x);
        if (quit) return;
        mark(x, r.v === 'good');
        if (r.v === 'good') { cheer(outfit); card.querySelector('.ans').insertAdjacentHTML('afterbegin', `<div class="big s fade" lang="ja">${ruby(x)}</div>`); sayLine(x.ja); step(); await wait(900); }
        else { oops(outfit); card.querySelector('.ans').insertAdjacentHTML('beforebegin', `<div class="big s fade" lang="ja">${ruby(x)}</div>`); await showMiss(card.querySelector('.ans'), r, x); await wait(400); }
        q.answer(r.v);
      } else { // copy: hear it, see it, say it back
        mood('tease');
        card.innerHTML = `<p class="ask">Say it back</p><div class="big s" lang="ja">${ruby(x)}</div><div class="mean">${meaning(x)}</div><div class="ans"></div>`;
        await sayLine(x.ja); if (quit) return;
        const r = await answer(card.querySelector('.ans'), x, { dunno: false });
        if (r.v === 'good') { pop(outfit, 'happy', 900); audio.sfx('tap', .4); } else { await showMiss(card.querySelector('.ans'), r, x); await wait(400); }
        q.answer(r.v);
      }
      await wait(150);
    }
  }

  async function build(x) {
    mood('idle'); let miss = 0;
    while (!quit) {
      const hint = miss === 1 && x.tokens?.length ? `<p class="ask">Starts with <span lang="ja" style="font-size:1.3rem">${esc(x.tokens[0])}</span>…</p>` : '';
      card.innerHTML = `<p class="ask">Build the sentence in Japanese</p><div class="big s mean">${meaning(x)}</div>${hint}<div class="ans"></div>`;
      if (miss >= 2) { card.querySelector('.ask').textContent = 'Listen, then say it back'; card.querySelector('.ans').insertAdjacentHTML('beforebegin', `<div class="big s" lang="ja">${ruby(x)}</div>`); await sayLine(x.ja); }
      const r = await answer(card.querySelector('.ans'), x, { dunno: miss < 2 }); if (quit) return;
      if (r.v === 'good') { mark(x, miss === 0); cheer(outfit); sayLine(x.ja); step(); await wait(1100); return; }
      mark(x, false); oops(outfit); miss = r.v === 'dunno' ? 2 : miss + 1;
      if (miss < 2) { card.querySelector('.ans').innerHTML = `<div class="result miss fade"><b>Not quite.</b>${r.heard ? `<div class="small">Heard: <span class="heard" lang="ja">${esc(r.heard)}</span></div>` : ''}<div class="small">Here’s a hint.</div></div>`; await wait(1400); }
    }
  }

  async function listenStep(h) {
    const art = ROLE_ART[h.role];
    mood('listen'); let tries = 0;
    while (!quit) {
      card.innerHTML = `<p class="ask">Listen and answer out loud</p>${art ? `<img src="assets/cast/${art}-talk.webp" alt="" style="height:8rem">` : ''}
        <button class="btn soft again">${I.play.replace('<svg', '<svg width="18" height="18" fill="currentColor"')} Hear it again</button><div class="heard-line"></div><div class="ans"></div>`;
      card.querySelector('.again').onclick = () => sayLine(h.ja, h.role);
      if (tries) card.querySelector('.heard-line').innerHTML = `<div class="ex"><span lang="ja">${esc(h.ja)}</span><br><small>${meaning(h)}</small></div>`;
      await sayLine(h.ja, h.role); if (quit) return;
      const r = await answer(card.querySelector('.ans'), h.reply);
      if (r.v === 'good') { mark(h.reply, tries === 0); cheer(outfit); step(); await wait(900); return; }
      oops(outfit); tries++; mark(h.reply, false);
      card.querySelector('.ans').insertAdjacentHTML('beforebegin', `<div class="ex fade"><span lang="ja">${esc(h.ja)}</span> → <b lang="ja">${esc(h.reply.ja)}</b></div>`);
      await showMiss(card.querySelector('.ans'), r, h.reply); await wait(500);
    }
  }

  async function manga(lines) {
    mood('happy');
    card.innerHTML = `<p class="ask">Your manga page</p><div class="manga">${lines.map((l, i) => `<div class="panel ${l.who === 'you' ? 'you' : ''}" data-i="${i}"><img alt="" src="${l.who === 'you' ? 'assets/ink/me-talk.webp' : `assets/ink/daru-${outfit}-${['idle', 'happy', 'tease', 'listen'][i % 4]}.webp`}"><div class="bubble" lang="ja">${esc(l.ja)}</div></div>`).join('')}</div>
      <div class="row" style="margin-top:1rem"><button class="btn soft play">${I.play.replace('<svg', '<svg width="18" height="18" fill="currentColor"')} Play</button><button class="btn go">Done</button></div>`;
    const play = async () => { for (const [i, l] of lines.entries()) { if (quit) return; const b = card.querySelector(`[data-i="${i}"] .bubble`); b?.classList.add('on'); b?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); await sayLine(l.ja, l.who === 'you' ? 'you' : 'daru'); b?.classList.remove('on'); await wait(250); } };
    card.querySelector('.play').onclick = play; play();
    await new Promise(r => card.querySelector('.go').onclick = () => { audio.stop(); r(); }); step();
  }

  async function sceneReward(id) {
    const sc = realScene(id); if (!sc) return;
    mood('happy');
    card.innerHTML = `<p class="ask">Real speed · ${esc(sc.title)}</p><div class="chat"></div><div class="row" style="margin-top:1rem"><button class="btn go">Done</button></div>`;
    const stop = playScene(card.querySelector('.chat'), sc);
    await new Promise(r => card.querySelector('.go').onclick = () => { stop(); r(); }); step();
  }

  async function done() {
    const all = [...results.values()], good = all.filter(r => r.firstTry).length;
    mood('cheer'); audio.sfx('done', .5); meter.style.width = '100%';
    card.innerHTML = `<img src="${DARU(outfit, 'cheer')}" alt="" style="height:12rem"><h2 style="margin:.25rem 0">Part done!</h2>
      <p>${good} of ${all.length} from memory on the first try.${all.length - good ? ` ${all.length - good} come back tomorrow.` : ''}</p><button class="btn wide go">Back to Today</button>`;
    await new Promise(r => card.querySelector('.go').onclick = r);
  }
}

// Recall or review: say each one from its meaning.
export function recallPart(items, title, sub, outfit = 'b') {
  const part = { title, sub, tip: null, learn: [], build: [], listen: [], manga: null, scene: null };
  return { part, run: root => runRecall(root, part, items, outfit) };
}
function runRecall(root, part, items, outfit) {
  const learnItems = items.map(c => ({ ...c, isNew: false }));
  return runPart(root, { ...part, learn: learnItems }, { outfit });
}
