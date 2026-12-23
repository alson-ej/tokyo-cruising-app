// One answer: listen hands-free (or type), check it, show what differed. Resolves to {v, heard}.
import * as mic from '../io/mic.js';
import * as asr from '../io/asr.js';
import * as audio from '../io/audio.js';
import { clips } from '../io/voice.js';
import { best, diff } from '../core/check.js';
import { sameAnswer } from '../core/kana.js';
import { I, esc } from './icons.js';

export const prefs = { typing: false, fallback: '' };
const WHY = {
  blocked: 'The microphone is blocked. Allow it for this site in your browser settings, then tap “Use the mic”. You can type for now.',
  missing: 'No microphone was found. You can type for now.',
  busy: 'Another app is using the microphone. Close it, then tap “Use the mic”. You can type for now.',
  failed: 'The microphone didn’t start. Tap “Use the mic” to try again, or type for now.',
  none: 'This browser can’t use the microphone. Open the app in Safari or Chrome to speak. You can type for now.',
};
const status = (box, t) => { const s = box.querySelector('.status'); if (s) s.textContent = t; };

const sames = (t, target) => [target, ...(target.also || [])].some(x => sameAnswer(t, x.ja));
// Play a line in the right voice. slow = 0.8x for showing what was wrong.
export async function sayLine(ja, who = 'you', slow = false) {
  const cs = clips(ja, who); if (!cs.length) return false;
  return audio.sequence(cs.map(c => ({ ...c, rate: slow ? 0.8 : 1 })), 250);
}

async function ensureModel(box) {
  if (asr.isReady()) return true;
  status(box, asr.downloaded() ? 'Getting the speech check ready…' : 'Getting the speech check ready. First time only, about 75 MB. Wi-Fi is best.');
  try { await asr.prepare(p => status(box, asr.downloaded() ? 'Getting the speech check ready…' : `Downloading the speech check… ${p}%`)); return true; }
  catch (e) { console.error(e); prefs.fallback = 'The speech check could not load on this phone, so answers are typed for now.'; return false; }
}

// The answer area while someone else is talking: the mic is there, resting, so nothing jumps when it's your turn.
export const resting = (t = 'Listen…') => prefs.typing || prefs.fallback || !mic.usable() ? `<p class="status">${t}</p>` : `<button class="mic" disabled aria-hidden="true">${I.mic}</button><p class="status">${t}</p>`;
// target: {ja, kj, kja}. opts: {dunno, who}. Renders into box (the answer area).
export function answer(box, target, { dunno = true, auto = true, signal = null } = {}) {
  return new Promise(resolve => {
    let ctrl = null, closed = false, tries = 0, empty = 0, busy = false;
    const end = r => { if (closed) return; closed = true; ctrl?.abort(); resolve(r); };
    signal?.addEventListener('abort', () => { audio.duck(false); end({ v: 'quit', heard: '' }); });
    const can = mic.usable(), note = prefs.fallback || (can || prefs.typing ? '' : WHY.none);
    const typed = prefs.typing || !!prefs.fallback || !can;
    box.classList.toggle('typed', typed);
    box.innerHTML = `
      ${typed ? `<form class="typing"><input lang="ja" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Type it in Japanese (kana or romaji)" placeholder="kana or romaji"><button class="btn">Check</button></form>`
        : `<button class="mic" aria-label="Speak"><span class="ring"></span>${I.mic}</button>`}
      <p class="status" role="status" aria-live="polite">${typed ? esc(note) : ''}</p>
      <div class="out"></div>
      <div class="row">${dunno ? '<button class="link dk">Don’t know</button>' : ''}${typed ? (can ? '<button class="link um">Use the mic</button>' : '') : '<button class="link ty">Type</button>'}</div>`;
    const out = box.querySelector('.out');
    box.querySelector('.dk')?.addEventListener('click', () => end({ v: 'dunno', heard: '' }));
    box.querySelector('.ty')?.addEventListener('click', () => { prefs.typing = true; ctrl?.abort(); closed = true; answer(box, target, { dunno, auto, signal }).then(resolve); });
    box.querySelector('.um')?.addEventListener('click', () => { prefs.typing = false; prefs.fallback = ''; closed = true; audio.unlock(); answer(box, target, { dunno, auto: true, signal }).then(resolve); });
    const judge = heard => {
      const { s, v, to } = best(heard, target, !typed); tries++;
      if (v === 'near' && tries < 2) { show('near', heard, 'Close. Once more.', to); audio.sfx('tap', .4); return again(); }
      end({ v: v === 'near' ? (s >= .5 ? 'good' : 'miss') : v, heard, s, to }); // close twice is fine; a different word isn't
    };
    const show = (cls, heard, msg, to) => {
      out.innerHTML = `<div class="result ${cls} fade"><b>${esc(msg)}</b><div class="small">Heard: <span class="heard" lang="ja">${esc(heard || '(nothing)')}</span></div><div class="diff" lang="ja">${diff(heard, to.kj || to.ja).map(x => x.ok ? esc(x.c) : `<span class="x">${esc(x.c)}</span>`).join('')}</div></div>`;
    };
    const again = () => typed ? box.querySelector('input')?.focus() : listen();
    if (typed) {
      const f = box.querySelector('form'), inp = f.querySelector('input');
      f.addEventListener('submit', e => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; const ok = sames(t, target) || best(t, target).s >= .95; inp.value = ''; ok ? end({ v: 'good', heard: t, s: 1 }) : judge(t); });
      setTimeout(() => inp.focus(), 50); return;
    }
    const btn = box.querySelector('.mic'), stage = box.closest('.drill')?.querySelector('.panel'); // he moves with your voice
    async function listen() {
      if (closed) return;
      ctrl?.abort(); ctrl = new AbortController();
      if (!(await ensureModel(box))) { closed = true; return answer(box, target, { dunno, auto, signal }).then(resolve); }
      btn.classList.add('on'); status(box, 'Listening… say it'); audio.duck(true);
      let early = null; // the check starts at the first short pause; if it already matches, there's no need to wait for more silence
      const onPause = (pcm, stop) => { if (busy) return; busy = true;
        const mine = early = asr.transcribe(pcm).catch(() => null).finally(() => { busy = false; });
        mine.then(h => { if (early === mine && h && best(h, target).v === 'good') stop(); }); };
      const r = await mic.listen({ signal: ctrl.signal, onPause, onResume: () => { early = null; }, onStart: () => status(box, 'Listening…'), onLevel: lv => { btn.style.setProperty('--lv', lv); stage?.style.setProperty('--lv', lv); } });
      stage?.style.setProperty('--lv', 0);
      btn.classList.remove('on'); audio.duck(false);
      if (closed) return;
      if (r.error) { prefs.fallback = WHY[r.error] || WHY.failed; closed = true; return answer(box, target, { dunno, auto, signal }).then(resolve); }
      if (!r.pcm) { status(box, 'I didn’t hear anything. Tap the mic and say it.'); return; }
      btn.classList.add('wait'); status(box, 'Checking…');
      try { const heard = (early && await early) || await asr.transcribe(r.pcm); if (closed) return; btn.classList.remove('wait'); if (!heard) { if (++empty < 2) { listen(); return; } status(box, 'I didn’t catch that. Tap the mic and try again.'); return; } status(box, ''); judge(heard); }
      catch (e) { console.error(e); btn.classList.remove('wait'); prefs.fallback = 'The speech check stopped working, so answers are typed for now.'; closed = true; answer(box, target, { dunno, auto, signal }).then(resolve); }
    }
    btn.addEventListener('click', () => { audio.unlock(); btn.classList.contains('on') ? ctrl?.abort() : listen(); });
    if (auto) listen(); else status(box, 'Tap the mic and say it');
  });
}
// After a miss: show heard vs target and play the target slowly.
export function showMiss(box, r, target, who) {
  box.innerHTML = `<div class="result miss fade"><b>${r.v === 'dunno' ? 'Here it is.' : 'Not quite.'}</b>${r.heard ? `<div class="small">Heard: <span class="heard" lang="ja">${esc(r.heard)}</span></div><div class="diff" lang="ja">${diff(r.heard, target.kj || target.ja).map(x => x.ok ? esc(x.c) : `<span class="x">${esc(x.c)}</span>`).join('')}</div>` : ''}</div>`;
  return sayLine(target.ja, who, true);
}
