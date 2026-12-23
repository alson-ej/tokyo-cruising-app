// Tokyo Cruising v3: tabs, Today, Map, Daru. State lives on the phone.
import * as db from './io/db.js';
import * as audio from './io/audio.js';
import { day, daysBetween, addDays, TRIP_START, TRIP_END } from './core/dates.js';
const PHRASE_FROM = addDays(TRIP_START, -7); // the phrasebook button shows from a week before the trip
import * as S from './core/state.js';
import { encode, decode } from './core/backup.js';
import { nextParts, TRIP_UNITS, LESSON_UNITS, tripChunks, lessonChunks, totals, tripPart } from './core/course.js';
import { TRIP } from './data/trip.js';
import { PACKS } from './data/lessons.js';
import { REAL } from './data/real.js';
import { tokyoMap } from './ui/tokyomap.js';
import { runPart } from './ui/part.js';
import { sceneList, sceneView } from './ui/scene.js';
import { phraseList } from './ui/phrase.js';
import { prefs } from './ui/speak.js';
import { toast, DARU } from './ui/fx.js';
import { I, esc } from './ui/icons.js';
import { CITY, TRAIN } from './ui/art.js';
import { partner, flat } from './ui/cast.js';
import { STORY } from './ui/cast.js';

const main = document.querySelector('main'), tabs = document.querySelector('nav.tabs');
let st = S.migrate(await db.load());
const save = () => db.save(st);
prefs.typing = !!st.typing;
const now = () => day();

/* ---- Daru's line: rules, not AI ---- */
function daruLine() {
  const t = now(), toTrip = daysBetween(t, TRIP_START), y = S.yesterdayItems(st).length, log = S.dayLog(st), h = new Date().getHours(), name = st.you || '';
  const hi = h < 11 ? 'Morning' : h < 18 ? 'Hey' : 'Evening';
  if (t >= TRIP_START && t <= TRIP_END) return `We're in Tokyo! Open the phrasebook before you walk into a shop.`;
  if (log.done.length && !nextUp()) return `All done for today. Sleep on it — tomorrow I'll check what stuck.`;
  if (y) return `${hi}${name ? ' ' + name : ''}! ${y} words from yesterday first. No peeking — say them from memory.`;
  if (toTrip > 0 && toTrip <= 60) return `Every phrase you can say out loud is one less panic at the counter. Let’s go!`;
  return `${hi}${name ? ' ' + name : ''}! Twenty minutes with me. Out loud, okay?`;
}

/* ---- Today ---- */
function plan() {
  let p = S.dayLog(st).plan;
  if (p && !S.dayLog(st).pv) p = null; // plans made before parts were kept in order
  if (!p) { st = S.withPlan({ ...st, log: { ...st.log, [now()]: { ...S.dayLog(st), plan: null } } }, null); p = S.todayPlan(st); st = S.withPlan(st, p); st.log[now()].pv = 2; save(); }
  return p;
}
const isDone = x => S.dayLog(st).done.includes(S.partKey(x));
const nextUp = () => plan().find(x => !isDone(x));
function cardArt(x, i) {
  if (x.kind === 'trip') return partner(x, x.node).src;
  if (x.kind === 'lesson') return DARU('a', ['cheer', 'go', 'happy', 'tease'][(x.node + i) % 4]);
  if (x.kind === 'recall') return DARU('b', 'tease');
  return DARU('b', 'listen');
}
function today() {
  const p = plan(), log = S.dayLog(st), next = nextUp(), mins = Math.round(log.sec / 60), toTrip = daysBetween(now(), TRIP_START);
  const inTrip = now() >= PHRASE_FROM && now() <= TRIP_END; // from a week before the trip to the end: offer the phrasebook on Today
  main.innerHTML = `<section class="hero">${CITY}${TRAIN}<div class="kata" lang="ja" aria-hidden="true">トー<br>キョー</div>
      ${toTrip > 0 ? `<div class="days"><b>${toTrip}</b>days to<br>Tokyo</div>` : ''}
      <button class="sq mus" aria-label="Music" aria-pressed="${!!st.music}">${I.sound.replace('<svg', '<svg fill="currentColor"')}</button>
      <img class="daru" alt="Daru" src="${DARU('b', next ? 'idle' : 'cheer')}"></section>
    <p class="talk">${esc(daruLine())}</p>
    <div class="wrap"><div class="cards">${p.map((x, i) => `<button class="card ${x.kind} ${isDone(x) ? 'done' : x === next ? 'next' : ''}" data-i="${i}"><b>${esc(x.title)}</b><small>${esc(x.sub || '')}</small><span class="n">${x.min} min</span><img alt="" src="${cardArt(x, i)}"></button>`).join('')}</div></div>
    <div class="dock">${inTrip ? `<a class="btn soft wide" href="#phrases">Trip phrasebook</a>` : ''}${next ? `<button class="btn wide start">${I.play.replace('<svg', '<svg fill="currentColor"')} Start: ${esc(next.title)}</button>` : ''}<button class="btn line wide more">Keep going</button></div>
    <p class="note">${mins ? `${mins} min today. ` : ''}${next ? '' : 'Today’s plan is done!'}</p>`;
  main.querySelectorAll('.card').forEach(b => b.onclick = () => open(p[+b.dataset.i]));
  main.querySelector('.start')?.addEventListener('click', () => open(next));
  main.querySelector('.more').onclick = keepGoing;
  main.querySelector('.mus').onclick = e => { st = { ...st, music: !st.music }; save(); audio.unlock(); audio.music(st.music); e.currentTarget.setAttribute('aria-pressed', st.music); };
}
function keepGoing() {
  const log = S.dayLog(st);
  if (log.sec >= 60 * 60) return toast('That’s an hour today. Rest — it sticks better tomorrow.');
  const taken = new Set(plan().map(S.partKey));
  const before = now() <= TRIP_END, cand = [...nextParts(before ? 'trip' : 'lesson', st.prog[before ? 'trip' : 'lesson']), ...nextParts(before ? 'lesson' : 'trip', st.prog[before ? 'lesson' : 'trip'])];
  const x = cand.find(c => !taken.has(S.partKey(c)));
  if (!x) return toast('You’ve finished everything there is. Reviews keep it fresh.');
  st = S.withPlan(st, [...plan(), { kind: x.kind, unit: x.unit, node: x.node, title: x.title, sub: x.sub, min: 6, newWords: x.newWords, patterns: x.patterns }]); save(); today();
}
async function open(ref) {
  await audio.unlock(); audio.music(false);
  let part;
  if (ref.kind === 'recall' || ref.kind === 'review') {
    const items = S.recallItems(st, ref.kind);
    if (!items.length) { st = markDone(ref); save(); return route(); }
    part = { title: ref.title, sub: `${items.length} from memory`, tip: null, learn: items.map(c => ({ ...c, isNew: false })), build: [], listen: [], manga: null, scene: null };
  } else part = S.makePart(ref);
  if (!part) { st = markDone(ref); save(); return route(); }
  const r = await runPart(main, part, { outfit: ref.kind === 'lesson' ? 'a' : 'b', ref });
  // Keep what was answered even if you left early; only a finished part moves you on.
  st = S.finish(st, r.complete ? ref : { kind: 'none' }, part, r.results, r.sec);
  if (r.complete) st = markDone(ref);
  save(); if (st.music) audio.music(true); route();
}
const markDone = ref => { const d = now(), log = S.dayLog(st, d); return { ...st, log: { ...st.log, [d]: { ...log, done: [...new Set([...log.done, S.partKey(ref)])] } } }; };

/* ---- Map: only known items count ---- */
function map() {
  const known = new Set(Object.values(st.cards).filter(S.isKnown).map(c => c.id)), tot = totals();
  const kt = [...known].filter(i => i.startsWith('phrase:')).length, kl = [...known].filter(i => i.startsWith('word:')).length;
  const stop = (u, label, done, of) => `<span class="${done >= of ? 'on' : done ? 'half' : ''}" title="${esc(label)}">${esc(label)}</span>`;
  main.innerHTML = `<section class="head y"><div class="kata" lang="ja" aria-hidden="true">ちず</div><p>Only what you can say from memory on 3 different days counts.</p><img alt="" src="${DARU('b', 'go')}"></section>
    <section class="sheet">
      <div class="track"><h3>Trip phrases <span>${kt} / ${tot.trip}</span></h3><div class="bar2"><i style="width:${kt / tot.trip * 100}%"></i></div>
      ${tokyoMap(TRIP_UNITS.map(u => { const d = st.prog.trip[u] || 0, of = tripChunks(u); return { label: TRIP.find(t => t.id === u).title, state: d >= of ? 'on' : d ? 'half' : '' }; }), REAL.map(s => ({ id: s.id, title: s.title, on: !!(st.scenes || {})[s.id] })))}
      <div class="stops num">${TRIP_UNITS.map((u, i) => stop(u, `${i + 1}  ${TRIP.find(t => t.id === u).title}`, st.prog.trip[u] || 0, tripChunks(u))).join('')}</div>
      <p class="maplegend"><span class="lg on"></span>Done <span class="lg half"></span>Started <span class="lg"></span>Not yet <span class="lg pin"></span>Scene practised</p></div>
      <div class="track"><h3>Lesson words <span>${kl} / ${tot.lesson}</span></h3><div class="bar2"><i style="width:${kl / tot.lesson * 100}%"></i></div>
      <div class="stops">${LESSON_UNITS.map((u, i) => stop(u, `${i + 1}. ${PACKS[u].title}`, st.prog.lesson[u] || 0, lessonChunks(u))).join('')}</div></div>
      <div class="track"><h3>Scenes practised <span>${Object.keys(st.scenes || {}).length} / ${REAL.length}</span></h3>
      <div class="stops">${REAL.map(s => `<span class="${(st.scenes || {})[s.id] ? 'on' : ''}">${esc(s.title)}</span>`).join('')}</div></div>
      <p class="small">Learning now: ${Object.values(st.cards).filter(c => !S.isKnown(c)).length} · Known: ${known.size}</p>
    </section>`;
  // Tap a station to practise its next part; tap a scene pin to open that scene.
  const tap = (el, fn) => { el.onclick = fn; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }; };
  main.querySelectorAll('[data-stn]').forEach(g => tap(g, () => goUnit(TRIP_UNITS[+g.dataset.stn])));
  main.querySelectorAll('[data-pin]').forEach(g => tap(g, () => { location.hash = 'scenes/' + g.dataset.pin; }));
}
async function goUnit(u) {
  const n = st.prog.trip[u] || 0;
  if (n >= tripChunks(u)) return toast('This unit is done. Reviews keep it fresh.');
  await open(tripPart(u, n));
}

/* ---- Daru tab ---- */
const FACES = ['assets/daru/b/idle.webp', 'assets/daru/b/happy.webp', 'assets/daru/a/cheer.webp', 'assets/daru/b/tease.webp', 'assets/cast/me-calm.webp', 'assets/cast/me-happy.webp', 'assets/cast/konbini-happy.webp', 'assets/cast/station-calm.webp'];
function daruTab() {
  main.innerHTML = `<section class="head"><div class="kata" aria-hidden="true">${esc(st.name || 'Daru')}</div><img alt="" src="${DARU('b', 'happy')}"></section><p class="talk">${esc(daruLine())}</p>
    <section class="sheet">
      <div class="set"><label>Her name <input type="text" class="nm" value="${esc(st.name || 'Daru')}" maxlength="20" style="max-width:55%"></label>
      <label>Your name <input type="text" class="you" value="${esc(st.you || '')}" maxlength="20" placeholder="optional" style="max-width:55%"></label></div>
      <h3>Your picture</h3><div class="avatars">${FACES.map((f, i) => `<button aria-pressed="${st.avatar === i}" data-i="${i}" aria-label="Picture ${i + 1}"><img alt="" src="${f}"></button>`).join('')}</div>
      <div class="set"><label class="toggle">Music <input type="checkbox" class="switch mu" ${st.music ? 'checked' : ''}></label>
      <label class="toggle">Type answers instead of speaking <input type="checkbox" class="switch ty" ${st.typing ? 'checked' : ''}></label></div>
      <h3>Trip phrasebook</h3><a class="btn soft wide" href="#phrases">Open the phrasebook</a>
      <h3>Backup code</h3><p class="small">Your progress is saved on this phone. Copy this code somewhere safe; paste it on a new phone to bring everything back.</p>
      <div class="row"><button class="btn soft mk">Make backup code</button><button class="btn soft rs">Restore from code</button></div>
      <div class="bk"></div>
      <h3>Credits</h3><ul class="credits">
        <li>Voices: AivisSpeech — かりん, まお, ほのか, コハク, にせ, fumifumi (AivisHub, ACML 1.0)</li>
        <li>Speech check: Whisper base (OpenAI, MIT) via Transformers.js</li>
        <li>Chinese meanings: Chinese Wiktionary via kaikki.org (CC BY-SA 4.0), converted with OpenCC</li>
        <li>Draft Chinese meanings (marked DRAFT) are drafted for review and not yet checked by a native speaker</li>
        <li>Example sentences: Tatoeba (CC BY 2.0 FR)</li>
        <li>Grammar: Tae Kim’s Japanese Grammar Guide, Chinese translation jpgramma (CC BY-NC-SA)</li>
        <li>Fonts: IPAex Mincho (IPA Font License), Noto Serif SC and Source Serif 4 (SIL OFL)</li>
      </ul></section>`;
  const $ = s => main.querySelector(s);
  $('.nm').onchange = e => { st = { ...st, name: e.target.value.trim() || 'Daru' }; save(); };
  $('.you').onchange = e => { st = { ...st, you: e.target.value.trim() }; save(); };
  main.querySelectorAll('.avatars button').forEach(b => b.onclick = () => { st = { ...st, avatar: +b.dataset.i }; save(); daruTab(); });
  $('.mu').onchange = e => { st = { ...st, music: e.target.checked }; save(); audio.unlock(); audio.music(st.music); };
  $('.ty').onchange = e => { st = { ...st, typing: e.target.checked }; prefs.typing = st.typing; save(); };
  $('.mk').onclick = async () => { const code = await encode({ ...st, plan: undefined }); $('.bk').innerHTML = `<textarea readonly aria-label="Backup code">${esc(code)}</textarea><button class="btn wide cp">Copy</button>`; $('.cp').onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Copied. Keep it somewhere safe.'); } catch { $('.bk textarea').select(); toast('Select the code and copy it.'); } }; };
  $('.rs').onclick = () => { $('.bk').innerHTML = `<textarea aria-label="Paste backup code" placeholder="Paste your tc3: code here"></textarea><button class="btn wide go">Restore</button>`; $('.go').onclick = async () => {
    try { const obj = await decode($('.bk textarea').value); if (!confirm('Replace the progress on this phone with the backup?')) return; st = S.migrate(obj); await save(); toast('Restored.'); route(); }
    catch { toast('That code didn’t work. Check you copied all of it.'); } }; };
}

/* ---- Router ---- */
function route() {
  audio.stop(); document.body.classList.remove('in-part');
  const h = location.hash.slice(1) || 'today', [tab, arg] = h.split('/');
  tabs.querySelectorAll('a').forEach(a => a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  window.scrollTo(0, 0);
  if (tab === 'scenes' && arg) return sceneView(main, arg, { onBack: () => { location.hash = 'scenes'; }, onPracticed: (id, g, n) => { st = { ...st, scenes: { ...(st.scenes || {}), [id]: Math.max((st.scenes || {})[id] || 0, g / n) } }; save(); } });
  if (tab === 'scenes') return sceneList(main, id => { location.hash = 'scenes/' + id; });
  if (tab === 'phrases') return phraseList(main);
  if (tab === 'map') return map();
  if (tab === 'daru') return daruTab();
  today();
}
tabs.innerHTML = [['today', 'Today', I.home], ['scenes', 'Scenes', I.scenes], ['map', 'Map', I.map], ['daru', 'Daru', I.daru]].map(([h, t, i]) => `<a href="#${h}">${i.replace('<svg', '<svg fill="currentColor"')}<span>${t}</span></a>`).join('');
addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.music(false); db.save(st); } else if (st.music && !document.body.classList.contains('in-part')) audio.music(true); });
document.addEventListener('pointerdown', () => { audio.unlock(); if (st.music && !document.body.classList.contains('in-part')) audio.music(true); }, { once: true });
// A new day while the app stays open: refresh Today.
let shown = now(); setInterval(() => { if (now() !== shown) { shown = now(); if (!document.body.classList.contains('in-part')) route(); } }, 60000);
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
