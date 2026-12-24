// Tokyo Cruising v3: tabs, Today, Map, Daru. State lives on the phone.
import * as db from './io/db.js';
import * as audio from './io/audio.js';
import * as mic from './io/mic.js';
import * as asr from './io/asr.js';
import { day, daysBetween, addDays, TRIP_START, TRIP_END } from './core/dates.js';
const PHRASE_FROM = addDays(TRIP_START, -7); // the phrasebook button shows from a week before the trip
import * as S from './core/state.js';
import { encode, decode } from './core/backup.js';
import { nextParts, nextEar, nextKana, earPart, lessonPart, kanaPart, kanaItem, kanaDone, lessonsDone, TRIP_UNITS, LESSON_UNITS, tripChunks, lessonChunks, totals, tripPart } from './core/course.js';
import * as SC from './core/scenes.js';
import { askPart, unlocked, ASK_N } from './core/ask.js';
import { KANA, kanaSet } from './data/kana.js';
import { lineMap } from './ui/linemap.js';
import { connect } from './ui/flags.js';
import { TRIP } from './data/trip.js';
import { PACKS } from './data/lessons.js';
import { REAL } from './data/real.js';
import { tokyoMap } from './ui/tokyomap.js';
import { runPart } from './ui/part.js';
import { sceneCards, sceneView, leaveScene, cardPic } from './ui/scene.js';
import { phraseList } from './ui/phrase.js';
import { prefs } from './ui/speak.js';
import { toast, DARU } from './ui/fx.js';
import { I, esc } from './ui/icons.js';
import { bg, placeOf, wins, UNIT } from './ui/places.js';
import { partner } from './ui/cast.js';
import { LOOKS, setLook, move } from './ui/look.js';

const main = document.querySelector('main'), tabs = document.querySelector('nav.tabs');
let st = S.migrate(await db.load());
const save = () => db.save(st);
connect(() => st.flags, f => { st = { ...st, flags: f }; save(); });
const zero = () => st.path === 'zero';
const fill = s => s.replace('<svg', '<svg fill="currentColor"');
prefs.typing = !!st.typing; setLook(st.look);
// Ask the phone not to clear saved progress when it runs low on space.
const kept = async () => { try { return (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch { return false; } };
if (st.path) kept();
const backedUp = () => { st = { ...st, backup: now() }; save(); };
const now = () => day();

/* ---- Daru's line: rules, not AI ---- */
function daruLine() {
  const t = now(), toTrip = daysBetween(t, TRIP_START), y = S.yesterdayItems(st).length, log = S.dayLog(st), h = new Date().getHours(), name = st.you || '';
  const hi = h < 11 ? 'Morning' : h < 18 ? 'Hey' : 'Evening';
  const nx = nextUp();
  if (nx && plan().some(x => x.held)) return `Lots of old words are waiting. We clear those first today. New ones come after.`;
  if (zero()) {
    if (!nx) return `All done for today. Sleep on it — tomorrow I'll check what stuck.`;
    if (nx.kind === 'kana') return nx.unit === 'K1' ? `Ten sounds today. Then you’ll say hello for real.` : `${hi}${name ? ' ' + name : ''}! New shapes today. Look, listen, say them out loud.`;
    if (nx.kind === 'trip') return `Close your eyes and copy me. Your ears learn this one.`;
    if (nx.kind === 'kcheck') return `Quick check. Which ones stuck?`;
    return y ? `${hi}${name ? ' ' + name : ''}! Yesterday’s ${y} first. From memory, no peeking.` : `${hi}${name ? ' ' + name : ''}! Out loud, okay?`;
  }
  if (t >= TRIP_START && t <= TRIP_END) return `We're in Tokyo! Open the phrasebook before you walk into a shop.`;
  if (!nx) return `All done for today. Sleep on it — tomorrow I'll check what stuck.`;
  if (nx.kind === 'scene') return ['', 'Just listen today. Real shops, real speed.', 'They ask, you answer. The Chinese is your only hint.', 'No text today. Ears only. You can do it.'][nx.step];
  if (nx.kind === 'ask') return `Five questions, no warning. Just like a real counter.`;
  if (y) return `${hi}${name ? ' ' + name : ''}! ${y} words from yesterday first. No peeking — say them from memory.`;
  if (toTrip > 0 && toTrip <= 60) return `Every phrase you can say out loud is one less panic at the counter. Let’s go!`;
  return `${hi}${name ? ' ' + name : ''}! Twenty minutes with me. Out loud, okay?`;
}

/* ---- Today ---- */
function plan() {
  let p = S.dayLog(st).plan;
  if (p && S.dayLog(st).pv !== 3 && !S.dayLog(st).done.length) p = null; // an unstarted plan from before the redesign
  if (!p) { st = S.withPlan({ ...st, log: { ...st.log, [now()]: { ...S.dayLog(st), plan: null } } }, null); p = S.todayPlan(st); st = S.withPlan(st, p); st.log[now()].pv = 3; save(); }
  return p;
}
const isDone = x => S.dayLog(st).done.includes(S.partKey(x));
const nextUp = () => plan().find(x => !isDone(x));
// Who stands in the picture: the staff you'll meet, or Daru herself.
function cardArt(x) {
  if (x.kind === 'kana' || x.kind === 'kcheck') return `<div class="tiles" lang="ja" aria-hidden="true">${kanaSet(KANA.find(k => k.id === x.unit)).slice(0, 4).map(c => `<i>${c}</i>`).join('')}</div>`;
  const src = x.kind === 'ask' ? 'assets/cast/konbini-talk.webp' : x.kind === 'scene' ? cardPic(x.scene) : x.kind === 'trip' ? partner(x, x.node).src : '';
  return src && !src.includes('daru') ? `<img class="p staff" alt="" src="${src}">` : '';
}
// The rest of the day, as a list.
const planRow = (x, i) => { const d = isDone(x); return `<li><button class="row ${d ? 'done' : ''}" data-grow data-i="${i}" ${d ? 'disabled' : ''}><span class="th">${bg(placeOf(x))}${cardArt(x)}</span><span><b>${esc(x.title)}</b><small>${d ? '✓ Done' : x.min + ' min'}</small></span>${d ? '' : I.go}</button></li>`; };
// A place with people who step out of its frame, and what Daru says.
const show = ({ at, look = 'on', line, art = '', pose, cls = '', title = '' }) => `<div class="show ${cls} ${art.includes('staff') ? '' : 'solo'}"><div class="frame">${bg(at, look)}</div>${title}${art}<img class="p daru" alt="Daru" src="${pose}"><p class="bal">${esc(line)}</p></div>`;
const heroLine = () => {
  const d = daysBetween(now(), TRIP_START), days = Object.values(st.log).filter(l => l.done?.length).length + (S.dayLog(st).done.length ? 0 : 1);
  if (zero()) return `<div class="days">Day <b>${days}</b></div>`;
  return d > 0 ? `<div class="days"><b>${d}</b>${d === 1 ? 'day' : 'days'} to Tokyo</div>` : '<div class="days">Tokyo</div>';
};
const kanaLeft = () => kanaDone(st.prog.kana) < KANA.length;
const goalLine = () => zero() ? (kanaLeft() ? `<b>${kanaDone(st.prog.kana)} of ${KANA.length}</b> kana lessons done` : `<b>${lessonsDone(st.prog.lesson)} of ${LESSON_UNITS.length}</b> lessons done`) : `<b>${SC.readyCount(st)} of ${REAL.length}</b> places lit`;
const windows = () => zero() ? (kanaLeft() ? wins(kanaDone(st.prog.kana), KANA.length) : wins(lessonsDone(st.prog.lesson), LESSON_UNITS.length)) : wins(SC.readyCount(st), REAL.length);
function today() {
  const p = plan(), log = S.dayLog(st), next = nextUp(), mins = Math.round(log.sec / 60);
  const inTrip = !zero() && now() >= PHRASE_FROM && now() <= TRIP_END; // from a week before the trip to the end: offer the phrasebook on Today
  const art = next ? cardArt(next) : '', pose = zero() ? DARU('a', next ? 'happy' : 'tease') : DARU('b', next ? 'idle' : 'tease'), rest = p.filter(x => x !== next), left = rest.filter(x => !isDone(x)).reduce((a, x) => a + x.min, 0);
  main.innerHTML = `<header class="top">${heroLine()}<button class="round mus" aria-label="Music" aria-pressed="${!!st.music}">${fill(I.sound)}</button></header>
    <section class="hero" data-grow>${show({ at: next ? placeOf(next) : 'room', look: next ? 'on' : 'lit', line: daruLine(), art, pose })}
      <div class="info"><h1>${esc(next ? next.title : 'All done')}</h1><p class="meta">${next ? `<span class="chip">${next.min} min</span>${esc(next.sub || '')}` : `${mins ? `<span class="chip">${mins} min today</span>` : ''}Stop here, or add a little.`}</p>
      <button class="btn wide ${next ? 'start' : 'more'}">${next ? fill(I.play) + 'Start' : 'Keep going'}</button></div></section>
    ${inTrip ? `<div class="pbk"><a class="btn soft wide" href="#phrases">Trip phrasebook</a></div>` : ''}
    ${rest.length ? `<div class="sec"><h2>${left ? 'Later today' : 'Done today'}</h2>${left ? `<span>${left} min</span>` : ''}</div><ul class="list">${p.map((x, i) => x === next ? '' : planRow(x, i)).join('')}</ul>` : ''}
    ${S.backupDue(st) ? `<div class="bkup"><p><b>Keep a backup</b>Your progress is only on this phone. Copy it, then paste it into Notes.</p><button class="btn soft" disabled>Copy</button></div>` : ''}
    <a class="gl" href="#${zero() ? 'map' : 'practice'}">${windows()}<span>${goalLine()}</span></a>`;
  standClear(main.querySelector('.show'));
  const bk = main.querySelector('.bkup button'); // the code is made first: Safari only allows copying straight from the tap
  if (bk) encode({ ...st, plan: undefined }).then(code => { bk.disabled = false; bk.onclick = async () => { try { await navigator.clipboard.writeText(code); backedUp(); bk.closest('.bkup').remove(); toast('Copied. Paste it into Notes.'); } catch { location.hash = 'daru'; toast('Use “Make backup code” here.'); } }; });
  main.querySelectorAll('.list button').forEach(b => b.onclick = () => open(p[+b.dataset.i]));
  main.querySelector('.start')?.addEventListener('click', () => open(next));
  main.querySelector('.more')?.addEventListener('click', keepGoing);
  main.querySelector('.mus').onclick = e => { st = { ...st, music: !st.music }; save(); audio.unlock(); audio.music(st.music); e.currentTarget.setAttribute('aria-pressed', st.music); };
}
// Daru and the staff stand below what she says, however long it is.
function standClear(box) { const f = () => { const b = box.querySelector('.bal'); box.style.setProperty('--under', `${b.offsetTop + b.offsetHeight}px`); }; f(); document.fonts?.ready.then(f); }
const slim = x => ({ kind: x.kind, unit: x.unit, node: x.node, title: x.title, sub: x.sub, min: x.kind === 'kana' ? 8 : 6, newWords: x.newWords, patterns: x.patterns, ...(x.ear ? { ear: true } : {}) });
function keepGoing() {
  const log = S.dayLog(st);
  if (log.sec >= 60 * 60) return toast('That’s an hour today. Rest — it sticks better tomorrow.');
  const taken = new Set(plan().map(S.partKey)), P = st.prog, trips = nextParts('trip', P.trip), lessons = nextParts('lesson', P.lesson), kana = nextKana(P.kana);
  const cand = zero() ? [kana, ...nextEar(P.trip), ...(kana ? [] : lessons)] : now() <= TRIP_END ? [...trips, ...lessons] : [...lessons, ...trips];
  const x = cand.find(c => c && !taken.has(S.partKey(c)));
  if (!x) return toast('You’ve finished everything there is. Reviews keep it fresh.');
  st = S.withPlan(st, [...plan(), slim(x)]); save(); today();
}

/* ---- First open: which path? ---- */
function choose() {
  tabs.hidden = true;
  main.innerHTML = `<section class="hero">${show({ at: 'gate', line: 'Hi, I’m Daru. Where are we starting from?', pose: DARU('b', 'idle'), cls: 'first', title: '<h1 class="kata" lang="ja" aria-label="Tokyo Cruising">トー<br>キョー</h1>' })}</section>
    <div class="paths"><button class="btn soft" data-p="trip"><b>I’m going to Tokyo</b><small>Real shop and station talk, ready by 19 February</small></button>
      <button class="btn" data-p="zero"><b>I’m starting from zero</b><small>Learn to read kana and say everyday things</small></button></div>
    <p class="note">You can change this later in the Daru tab.</p>`;
  standClear(main.querySelector('.show'));
  main.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { setPath(b.dataset.p); route(); });
}
function setPath(path) {
  st = { ...st, path }; const log = S.dayLog(st);
  const keep = (log.plan || []).filter(isDoneRef); // what you finished today stays on the list
  st = S.withPlan(st, null); const fresh = S.todayPlan(st).filter(x => !keep.some(k => S.partKey(k) === S.partKey(x)));
  st = S.withPlan(st, [...keep, ...fresh]); st.log[now()].pv = 3; save();
}
const isDoneRef = x => S.dayLog(st).done.includes(S.partKey(x));

const headRow = (ja, en, right = '') => `<header class="hd"><h1 class="kata" lang="ja" aria-label="${en}">${ja}</h1>${right}</header>`;
/* ---- Practice: scenes, plus the phrasebook (Tokyo) or kana drill (zero) ---- */
function practice() {
  const known = KANA.filter(k => st.prog.kana[k.id]).flatMap(kanaSet);
  main.innerHTML = `${headRow('れんしゅう', 'Practice', wins(SC.readyCount(st), REAL.length))}
    <div class="list">${zero() ? `<button class="row kd1"><span class="ico" lang="ja" aria-hidden="true">あ</span><span><b>Kana drill</b><small>${known.length ? known.length > 15 ? `15 at random from the ${known.length} you’ve met` : `All ${known.length} you’ve met, shuffled` : 'Opens after your first kana lesson'}</small></span>${I.go}</button>`
      : `<a class="row" href="#phrases"><span class="ico">${I.card}</span><span><b>Trip phrasebook</b><small>Cards to play or show</small></span>${I.go}</a>
      <button class="row sq5"><span class="ico">${I.chat}</span><span><b>Surprise questions</b><small>${unlocked(st.prog.trip).length >= ASK_N ? 'Five from staff, no text' : 'After “Prices and paying”'}</small></span>${I.go}</button>`}</div>
    <div class="sec"><h2>Places</h2><span>${SC.readyCount(st)} of ${REAL.length} lit</span></div>
    ${sceneCards(st)}
    <p class="note">${zero() ? 'These are at full speed. Best once you can read kana.' : 'Pass a place without text on two days to light it.'}</p>`;
  main.querySelectorAll('.scene').forEach(b => b.onclick = () => { location.hash = 'scenes/' + b.dataset.id; });
  main.querySelector('.sq5')?.addEventListener('click', () => unlocked(st.prog.trip).length >= ASK_N ? open({ kind: 'ask', title: 'Surprise questions' }) : toast('Finish “Prices and paying” first.'));
  main.querySelector('.kd1')?.addEventListener('click', () => {
    if (!known.length) return toast('Start with Hiragana 1 on Today.');
    const pick = known.map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).slice(0, 15).map(x => x[1]);
    open({ kind: 'kdrill', title: 'Kana drill' }, { title: 'Kana drill', tip: null, learn: pick.map(c => kanaItem(c)), build: [], listen: [], manga: null, scene: null, plain: true });
  });
}
async function open(ref, given = null) {
  if (ref.kind === 'scene') { audio.unlock(); location.hash = `scenes/${ref.scene}/${ref.step}`; return; }
  if (!prefs.typing && !prefs.fallback && mic.usable()) asr.prepare().catch(() => {}); // ready before the first answer, not after it
  await audio.unlock(); audio.music(false);
  let part = given;
  if (part) { /* made by the caller */ }
  else if (ref.kind === 'ask') part = askPart(st, now());
  else if (ref.kind === 'recall' || ref.kind === 'review') {
    const items = S.recallItems(st, ref.kind);
    if (!items.length) { st = markDone(ref); save(); return route(); }
    part = { title: ref.title, sub: `${items.length} from memory`, tip: null, learn: items.map(c => ({ ...c, isNew: false })), build: [], listen: [], manga: null, scene: null, plain: items.some(c => c.type === 'kana') };
  } else part = S.makePart(ref);
  if (!part) { st = markDone(ref); save(); return route(); }
  if (['trip', 'lesson'].includes(ref.kind)) part.mix = S.mixItems(st, part);
  let run; await move(() => { run = runPart(main, part, { outfit: ref.kind === 'lesson' || zero() ? 'a' : 'b', ref }); }, 'open');
  const r = await run;
  // Keep what was answered even if you left early; only a finished part moves you on.
  st = S.finish(st, r.complete ? ref : { kind: 'none' }, part, r.results, r.sec);
  if (r.complete) st = markDone(ref);
  save(); if (st.music) audio.music(true); route();
}
const markDone = ref => { const d = now(), log = S.dayLog(st, d); return { ...st, log: { ...st.log, [d]: { ...log, done: [...new Set([...log.done, S.partKey(ref)])] } } }; };

/* ---- Map: only known items count ---- */
function zeroMap() {
  main.innerHTML = `${headRow('ちず', 'Map')}<p class="secn">${goalLine()}</p><section class="sheet">${lineMap(st)}</section>`;
  main.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const [kind, u] = b.dataset.go.split(':'), n = kind === 'ear' ? st.prog.trip[u] || 0 : st.prog.lesson[u] || 0;
    const p = kind === 'kana' ? kanaPart(u) : kind === 'ear' ? earPart(u, n) : lessonPart(u, n);
    p ? open(slim(p)) : toast('This stop is done. Reviews keep it fresh.');
  });
}
function map() {
  if (zero()) return zeroMap();
  const known = new Set(Object.values(st.cards).filter(S.isKnown).map(c => c.id)), tot = totals();
  const kt = [...known].filter(i => i.startsWith('phrase:')).length, kl = [...known].filter(i => i.startsWith('word:')).length;
  const stop = (u, label, done, of) => `<span class="${done >= of ? 'on' : done ? 'half' : ''}" title="${esc(label)}">${esc(label)}</span>`;
  main.innerHTML = `${headRow('ちず', 'Map', wins(SC.readyCount(st), REAL.length))}<p class="secn">Phrases and words count once you’ve said them from memory on 3 different days.</p>
    <section class="sheet">
      <div class="track"><h3>Trip phrases <span>${kt} / ${tot.trip}</span></h3><div class="bar2"><i style="width:${kt / tot.trip * 100}%"></i></div>
      ${tokyoMap(TRIP_UNITS.map(u => { const d = st.prog.trip[u] || 0, of = tripChunks(u); return { label: TRIP.find(t => t.id === u).title, state: d >= of ? 'on' : d ? 'half' : '' }; }), REAL.map(s => ({ id: s.id, title: s.title, on: SC.isReady(st, s.id), half: !!SC.progress(st, s.id).step })))}
      <p class="maplegend"><span class="lg"></span>Not yet <span class="lg half"></span>Started <span class="lg on"></span>Finished</p>
      <div class="units">${TRIP_UNITS.map((u, i) => { const d = st.prog.trip[u] || 0, of = tripChunks(u), t = TRIP.find(x => x.id === u).title; return `<button class="spot ${d >= of ? 'lit' : ''}" data-grow data-u="${u}"><span class="fr">${bg(UNIT[u], d >= of ? 'lit' : d ? 'on' : 'new')}<span class="chip ${d >= of ? 'ready' : ''}">${d >= of ? '✓ Done' : `${d} of ${of}`}</span></span><b>${i + 1}. ${esc(t)}</b></button>`; }).join('')}</div></div>
      <div class="track"><h3>Lesson words <span>${kl} / ${tot.lesson}</span></h3><div class="bar2"><i style="width:${kl / tot.lesson * 100}%"></i></div>
      <div class="stops">${LESSON_UNITS.map((u, i) => stop(u, `${i + 1}. ${PACKS[u].title}`, st.prog.lesson[u] || 0, lessonChunks(u))).join('')}</div></div>
      <p class="small">Learning now: ${Object.values(st.cards).filter(c => !S.isKnown(c)).length} · Known: ${known.size}</p>
    </section>`;
  // Tap a station to practise its next part; tap a scene pin to open that scene.
  const tap = (el, fn) => { el.onclick = fn; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }; };
  main.querySelectorAll('[data-stn]').forEach(g => tap(g, () => goUnit(TRIP_UNITS[+g.dataset.stn])));
  main.querySelectorAll('[data-u]').forEach(b => b.onclick = () => goUnit(b.dataset.u));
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
  main.innerHTML = `<header class="top"><h1 class="kata">${esc(st.name || 'Daru')}</h1></header><section class="hero">${show({ at: 'room', line: daruLine(), pose: DARU('b', 'happy'), cls: 'far' })}<div class="info"></div></section>
    <section class="sheet">
      <div class="set"><label>Her name <input type="text" class="nm" value="${esc(st.name || 'Daru')}" maxlength="20" style="max-width:55%"></label>
      <label>Your name <input type="text" class="you" value="${esc(st.you || '')}" maxlength="20" placeholder="optional" style="max-width:55%"></label></div>
      <h3>Your path</h3><div class="seg" role="group" aria-label="Your path"><button data-p="trip" aria-pressed="${!zero()}">Going to Tokyo</button><button data-p="zero" aria-pressed="${zero()}">From zero</button></div>
      <h3>Light or dark</h3><div class="seg" role="group" aria-label="Light or dark">${LOOKS.map(([k, t]) => `<button data-look="${k}" aria-pressed="${(st.look || 'auto') === k}">${t}</button>`).join('')}</div>
      <h3>Your picture</h3><div class="avatars">${FACES.map((f, i) => `<button aria-pressed="${st.avatar === i}" data-i="${i}" aria-label="Picture ${i + 1}"><img alt="" src="${f}"></button>`).join('')}</div>
      <div class="set"><label class="toggle">Music <input type="checkbox" class="switch mu" ${st.music ? 'checked' : ''}></label>
      <label class="toggle">Type answers instead of speaking <input type="checkbox" class="switch ty" ${st.typing ? 'checked' : ''}></label></div>
      ${zero() ? '' : '<h3>Trip phrasebook</h3><a class="btn soft wide" href="#phrases">Open the phrasebook</a>'}
      ${Object.keys(st.flags).length ? `<h3>Flagged Chinese</h3><ul class="flags">${Object.entries(st.flags).map(([ja, zh]) => `<li><span lang="ja">${esc(ja)}</span><span lang="zh-Hans">${esc(zh)}</span></li>`).join('')}</ul><button class="btn soft wide fcopy">Copy the list</button>` : ''}
      <h3>Backup code</h3><p class="small">Your progress is saved on this phone. Copy this code somewhere safe; paste it on a new phone to bring everything back.</p>
      <div class="set"><button class="btn soft wide mk">Make backup code</button><button class="btn soft wide rs">Restore from code</button></div>
      <div class="bk"></div>
      <p class="small keep"></p>
      ${asr.speed() ? `<p class="small">Speech check on this phone: ${esc(asr.speed())} per answer.</p>` : ''}
      <h3>Credits</h3><ul class="credits">
        <li>Voices: AivisSpeech — かりん, まお, ほのか, コハク, にせ, fumifumi (AivisHub, ACML 1.0)</li>
        <li>Speech check: Whisper base (OpenAI, MIT) via Transformers.js</li>
        <li>Chinese meanings: Chinese Wiktionary via kaikki.org (CC BY-SA 4.0), converted with OpenCC</li>
        <li>Chinese with a “not checked yet” note was drafted for this app and still needs checking</li>
        <li>Example sentences: Tatoeba (CC BY 2.0 FR)</li>
        <li>Grammar: Tae Kim’s Japanese Grammar Guide, Chinese translation jpgramma (CC BY-NC-SA)</li>
        <li>Fonts: IPAex Mincho (IPA Font License), Noto Serif SC, Source Serif 4, Dela Gothic One and M PLUS Rounded 1c (SIL OFL)</li>
      </ul></section>`;
  standClear(main.querySelector('.show'));
  const $ = s => main.querySelector(s), keep = $('.keep');
  kept().then(ok => { keep.textContent = (ok ? 'This phone has agreed to keep your progress.' : 'This phone may clear your progress if the app isn’t used for a while. Add it to your home screen and copy a backup.') + (st.backup ? ` Last backup: ${st.backup}.` : ' No backup copied yet.'); });
  main.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { st = { ...st, look: b.dataset.look }; save(); move(() => { setLook(st.look); main.querySelectorAll('[data-look]').forEach(x => x.setAttribute('aria-pressed', x === b)); }, 'look'); });
  main.querySelectorAll('.seg [data-p]').forEach(b => b.onclick = () => { if (st.path === b.dataset.p) return; setPath(b.dataset.p); daruTab(); toast('Path changed. Your progress on both is kept.'); });
  $('.fcopy')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(Object.entries(st.flags).map(([a, b]) => `${a} | ${b}`).join('\n')); toast('Copied.'); } catch { toast('Copying is blocked here. Take a screenshot instead.'); } });
  $('.nm').onchange = e => { st = { ...st, name: e.target.value.trim() || 'Daru' }; save(); };
  $('.you').onchange = e => { st = { ...st, you: e.target.value.trim() }; save(); };
  main.querySelectorAll('.avatars button').forEach(b => b.onclick = () => { st = { ...st, avatar: +b.dataset.i }; save(); daruTab(); });
  $('.mu').onchange = e => { st = { ...st, music: e.target.checked }; save(); audio.unlock(); audio.music(st.music); };
  $('.ty').onchange = e => { st = { ...st, typing: e.target.checked }; prefs.typing = st.typing; save(); };
  $('.mk').onclick = async () => { const code = await encode({ ...st, plan: undefined }); $('.bk').innerHTML = `<textarea readonly aria-label="Backup code">${esc(code)}</textarea><button class="btn wide cp">Copy</button>`; $('.cp').onclick = async () => { try { await navigator.clipboard.writeText(code); backedUp(); toast('Copied. Keep it somewhere safe.'); } catch { $('.bk textarea').select(); toast('Select the code and copy it.'); } }; };
  $('.rs').onclick = () => { $('.bk').innerHTML = `<textarea aria-label="Paste backup code" placeholder="Paste your tc3: code here"></textarea><button class="btn wide go">Restore</button>`; $('.go').onclick = async () => {
    try { const obj = await decode($('.bk textarea').value); if (!confirm('Replace the progress on this phone with the backup?')) return; st = S.migrate(obj); await save(); setLook(st.look); toast('Restored.'); route(); }
    catch { toast('That code didn’t work. Check you copied all of it.'); } }; };
}

/* ---- Router ---- */
const TABS = ['today', 'practice', 'map', 'daru'], deep = {}; let shownTab = '', first = true;
function route() {
  leaveScene(); mic.close(); audio.stop();
  const [tab, arg] = (location.hash.slice(1) || 'today').split('/'), was = !!main.querySelector('.bar, .fin, .night'), i = n => TABS.indexOf(n === 'scenes' || n === 'phrases' ? 'practice' : n);
  const kind = tab === 'scenes' && arg ? 'open' : was ? 'back' : 'tab', dir = i(tab) < i(shownTab) ? -1 : 1;
  if (first) { first = false; shownTab = tab; return draw(); }
  if (!was) deep[shownTab] = scrollY; // Practice, Map and Daru come back where you left them; Today always starts at the top
  shownTab = tab; return move(draw, kind, dir);
}
function draw() {
  document.body.classList.remove('in-part');
  if (!st.path) return choose();
  tabs.hidden = false;
  const h = location.hash.slice(1) || 'today', [tab, arg, step] = h.split('/'), lit = tab === 'scenes' || tab === 'phrases' ? 'practice' : tab;
  tabs.querySelectorAll('a').forEach(a => a.hash === '#' + lit ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  tabs.style.setProperty('--at', Math.max(0, TABS.indexOf(lit)));
  if (tab === 'scenes' && arg) {
    window.scrollTo(0, 0);
    audio.music(false); document.body.classList.add('in-part');
    const planned = S.dayLog(st).plan?.find(x => x.kind === 'scene' && x.scene === arg);
    return sceneView(main, arg, +step, { getState: () => st, onBack: () => { location.hash = planned ? 'today' : 'practice'; },
      onResult: (id, n, ok, sec) => { const d = now(); st = SC.record(st, id, n, ok, d); const log = S.dayLog(st, d); st = { ...st, log: { ...st.log, [d]: { ...log, sec: log.sec + sec } } }; if (planned && n >= planned.step) st = markDone(planned); save(); } });
  }
  if (st.music) audio.music(true);
  if (tab === 'scenes' || tab === 'practice') practice();
  else if (tab === 'phrases') phraseList(main);
  else if (tab === 'map') map();
  else if (tab === 'daru') daruTab();
  else today();
  window.scrollTo(0, tab === 'today' ? 0 : deep[tab] || 0);
}
tabs.innerHTML = [['today', 'Today', I.home], ['practice', 'Practice', I.scenes], ['map', 'Map', I.map], ['daru', 'Daru', I.daru]].map(([h, t, i]) => `<a href="#${h}">${i.replace('<svg', '<svg fill="currentColor"')}<span>${t}</span></a>`).join('');
addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (document.hidden) { mic.close(); audio.music(false); db.save(st); } else if (st.music && !document.body.classList.contains('in-part')) audio.music(true); });
document.addEventListener('pointerdown', () => { audio.unlock(); if (st.music && !document.body.classList.contains('in-part')) audio.music(true); }, { once: true });
// A new day while the app stays open: refresh Today.
let shown = now(); setInterval(() => { if (now() !== shown) { shown = now(); if (!document.body.classList.contains('in-part')) route(); } }, 60000);
route();
// Once the speech check has been downloaded, get it ready in the background so the first answer isn't kept waiting.
if (asr.downloaded() && !prefs.typing && mic.usable()) setTimeout(() => asr.prepare().catch(() => {}), 1500);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
