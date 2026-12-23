// Trip phrasebook: each trip place, what you say and what people say back. Tap a line for a full-screen card to play or show.
import { TRIP } from '../data/trip.js';
import { zhOf, furi, longest } from './ja.js';
import { lineNote, wire } from './flags.js';
import { TRIP_ROLE, plain } from '../core/course.js';
import { clips } from '../io/voice.js';
import * as audio from '../io/audio.js';
import * as asr from '../io/asr.js';
import { sayLine } from './speak.js';
import { DARU } from './fx.js';
import { I, esc } from './icons.js';

const meaning = (ja, en) => zhOf(ja) ? `<span lang="zh-Hans">${esc(zhOf(ja))}</span>` : en ? `<span class="en">${esc(en)}</span><span class="badge" title="No Chinese source yet">EN</span>` : '';
// English for a reply line, taken from the matching "you say" line anywhere in the trip.
const englishFor = ja => TRIP.flatMap(t => t.say).find(s => s[0] === ja)?.[1] || '';

const row = ({ ja, kj = '', en = '', who = 'you', cls = '', tag = '' }) => `
  <button class="pb ${cls}" data-ja="${esc(ja)}" data-kj="${esc(plain(kj))}" data-en="${esc(en)}" data-who="${esc(who)}" aria-label="Open card: ${esc(ja)}">
    <span class="sp">${I.play.replace('<svg', '<svg fill="currentColor"')}</span>
    <span class="tx">${tag ? `<small class="tag">${esc(tag)}</small>` : ''}<b lang="ja">${esc(ja)}</b>${kj && plain(kj) !== ja ? `<i lang="ja">${esc(plain(kj))}</i>` : ''}${meaning(ja, en) ? `<small>${meaning(ja, en)}</small>` : ''}</span>
  </button>`;

function place(t, i) {
  const who = TRIP_ROLE[t.id];
  const say = t.say.map(([ja, en, kj]) => row({ ja, kj, en })).join('');
  const hear = t.hear.map(([ja, en, reply]) => row({ ja, en, who, tag: 'They say' })
    + (reply ? row({ ja: reply, en: englishFor(reply), tag: 'Your answer', cls: 'answer' }) : '')).join('');
  return `<details class="place"${i === 0 ? ' open' : ''}>
    <summary><span class="no">${i + 1}</span><span class="pt"><b>${esc(t.title)}</b><small>${esc(t.scene)}</small></span></summary>
    <h4>You say</h4>${say}
    ${t.hear.length ? `<h4>They say</h4>${hear}` : ''}
  </details>`;
}

// Full-screen card: big enough to turn round and show across a counter.
function openCard({ ja, kj, en, who }, title, from) {
  const d = document.createElement('dialog'); d.className = 'card-full'; d.setAttribute('aria-label', ja);
  d.innerHTML = `<div class="ctop"><button class="sq cx" aria-label="Close">${I.x}</button><span>${esc(title)}</span></div>
    <div class="cbig" lang="ja" style="--n:${longest(ja)}">${furi(ja, kj)}</div>
    <p class="czh">${meaning(ja, en)}</p>${lineNote(ja)}
    <div class="cb"><button class="btn cp">${I.play.replace('<svg', '<svg fill="currentColor"')} Play</button><button class="btn line cs">Slow</button></div>`;
  const close = () => { audio.stop(); d.close(); d.remove(); removeEventListener('hashchange', close); from.focus(); };
  d.querySelector('.cx').onclick = close; d.addEventListener('cancel', e => { e.preventDefault(); close(); }); addEventListener('hashchange', close);
  d.querySelector('.cp').onclick = () => sayLine(ja, who); d.querySelector('.cs').onclick = () => sayLine(ja, who, true);
  wire(d); document.body.append(d); d.showModal(); sayLine(ja, who);
}

const CACHE = 'tc-audio'; // kept across app updates: the service worker only clears caches named tc3-*

// Every clip the phrasebook plays, so it can be saved for use without signal.
export function phraseUrls() {
  const set = new Set();
  const add = (text, who) => clips(text, who).forEach(c => set.add(c.url));
  for (const t of TRIP) {
    for (const [ja] of t.say) add(ja, 'you');
    for (const [ja, , reply] of t.hear) { add(ja, TRIP_ROLE[t.id]); if (reply) add(reply, 'you'); }
  }
  return [...set];
}

export function phraseList(root) {
  root.innerHTML = `<section class="head y"><div class="kata" lang="ja" aria-hidden="true">ことば</div><p>Tap a line for a big card you can play or show.</p><img alt="" src="${DARU('b', 'go')}"></section>
    <div class="phr">
      <div class="phr-bar"><a class="btn soft" href="#practice">Back</a><button class="btn line save">Save audio for offline</button></div>
      <p class="phr-note small" role="status"></p>
      <section class="prep" aria-label="Before you fly">
        <h3>Before you fly</h3>
        <div class="pr"><div><b>Speech check</b><small class="speech-st">Checking…</small></div><button class="btn soft speech-get">Get it now</button></div>
        <div class="pr"><div><b>Phrasebook audio</b><small class="audio-st">Checking…</small></div></div>
      </section>
      ${TRIP.map(place).join('')}
    </div>`;
  const note = root.querySelector('.phr-note');
  const speechSt = root.querySelector('.speech-st'), audioSt = root.querySelector('.audio-st'), speechBtn = root.querySelector('.speech-get');
  const showSpeech = (text) => { speechSt.textContent = text; };
  const showAudio = async () => {
    const urls = phraseUrls(); let saved = 0;
    if ('caches' in self) {
      const keys = new Set((await (await caches.open(CACHE)).keys()).map(r => new URL(r.url).pathname));
      saved = urls.filter(u => keys.has(new URL(u, location.href).pathname)).length;
    }
    audioSt.textContent = saved === urls.length ? `All ${urls.length} clips saved on this phone` : `${saved} of ${urls.length} clips saved. Tap “Save audio for offline” on Wi-Fi.`;
  };
  showSpeech(asr.isReady() ? 'Ready on this phone' : 'Not ready yet. Get it on Wi-Fi (about 75 MB).');
  speechBtn.onclick = async () => {
    speechBtn.disabled = true; showSpeech('Getting it ready… 0%');
    try { await asr.prepare(p => showSpeech(`Getting it ready… ${p}%`)); showSpeech('Ready on this phone'); }
    catch { showSpeech('Could not load here. Try again on Wi-Fi.'); }
    speechBtn.disabled = false;
  };
  showAudio();
  root.querySelectorAll('.pb').forEach(b => b.onclick = async () => {
    await audio.unlock();
    openCard(b.dataset, b.closest('.place').querySelector('summary b').textContent, b);
  });
  root.querySelector('.save').onclick = async e => {
    const btn = e.currentTarget, urls = phraseUrls();
    let done = 0, failed = 0; btn.disabled = true;
    if (!('caches' in self)) { btn.disabled = false; note.textContent = 'This browser cannot save audio offline.'; return; }
    const cache = await caches.open(CACHE);
    for (const u of urls) {
      try { await cache.add(u); } catch { failed++; }
      done++; note.textContent = `Saving audio… ${done} / ${urls.length}`;
    }
    btn.disabled = false;
    note.textContent = failed ? `${failed} clips could not be saved. Try again on Wi-Fi.` : `${urls.length} clips saved on this phone.`;
    showAudio();
  };
}
