// Trip-week phrasebook: each trip place, what you say and what people say back. Tap a line to hear it.
import { TRIP } from '../data/trip.js';
import { WORDS, LINES } from '../data/zh.js';
import { TRIP_ROLE } from '../core/course.js';
import { clips } from '../io/voice.js';
import * as audio from '../io/audio.js';
import * as asr from '../io/asr.js';
import { sayLine } from './speak.js';
import { DARU } from './fx.js';
import { I, esc } from './icons.js';

// Same convention as lessons: human Chinese when we have it, a DRAFT badge for drafted meanings, otherwise English marked EN.
const meaning = (ja, en) => {
  const zh = WORDS[ja]?.zh || LINES[ja]?.zh || '', draft = !WORDS[ja]?.zh && LINES[ja]?.src === 'draft';
  if (zh) return `<span lang="zh-Hans">${esc(zh)}</span>${draft ? '<span class="badge draft" title="Drafted, not yet checked by a native speaker">DRAFT</span>' : ''}`;
  return en ? `<span class="en">${esc(en)}</span><span class="badge" title="No human Chinese source yet">EN</span>` : '';
};
// English for a reply line, taken from the matching "you say" line anywhere in the trip.
const englishFor = ja => TRIP.flatMap(t => t.say).find(s => s[0] === ja)?.[1] || '';

const row = ({ ja, kj = '', en = '', who = 'you', cls = '', tag = '' }) => `
  <button class="pb ${cls}" data-ja="${esc(ja)}" data-who="${esc(who)}" aria-label="Play: ${esc(ja)}">
    <span class="sp">${I.play.replace('<svg', '<svg fill="currentColor"')}</span>
    <span class="tx">${tag ? `<small class="tag">${esc(tag)}</small>` : ''}<b lang="ja">${esc(ja)}</b>${kj ? `<i lang="ja">${esc(kj)}</i>` : ''}${meaning(ja, en) ? `<small>${meaning(ja, en)}</small>` : ''}</span>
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
  root.innerHTML = `<section class="head y"><div class="kata" lang="ja" aria-hidden="true">ことば</div><p>Tap a line to hear it. Tap again to repeat.</p><img alt="" src="${DARU('b', 'go')}"></section>
    <div class="phr">
      <div class="phr-bar"><a class="btn soft" href="#today">Back to Today</a><button class="btn line save">Save audio for offline</button></div>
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
    b.classList.add('on');
    await sayLine(b.dataset.ja, b.dataset.who);
    b.classList.remove('on');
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
