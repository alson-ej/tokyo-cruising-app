// Real-speed scenes in three steps: listen with the text, say your lines from Chinese prompts, then no text.
import * as audio from '../io/audio.js';
import { realClip } from '../io/voice.js';
import { REAL } from '../data/real.js';
import * as SC from '../core/scenes.js';
import { answer, resting, replay } from './speak.js';
import { wave, wireWaves } from './wave.js';
import { bg, place, SCENE, lights, wins } from './places.js';
import { right, newRun, oops } from './fx.js';
import { I, esc } from './icons.js';
import { zhOf, isDraft, furi } from './ja.js';
import { figure, setPose, standBelow, talking, nod } from './figure.js';
import { staffPose, mePose, me as mePic } from './cast.js';
import { lineNote, wire, flagged, toggle } from './flags.js';

const ART = { konbini: 'konbini', station: 'station', directions: 'station', cafe: 'cafe', restaurant: 'cafe', hotel: 'hotel', smalltalk: null };
const pose = (sc, w, p) => w === 'd' || !ART[sc.id] ? `assets/daru/a/${{ talk: 'tease', calm: 'idle', happy: 'happy' }[p]}.webp` : w === 'a' ? 'assets/cast/station-guide.webp' : staffPose(ART[sc.id], { talk: 'speak', calm: 'stand', happy: 'glad' }[p]).src;
const look = (sc, w, p) => ({ src: pose(sc, w, p), flip: ART[sc.id] === 'hotel' && w !== 'd' && p === 'talk' });
export const face = (sc, w) => w === 'y' ? 'assets/cast/me-stand.webp' : w === 'd' || !ART[sc.id] ? 'assets/daru/b/happy.webp' : pose(sc, w, 'calm');
const who = (sc, w) => w === 'y' ? 'You' : w === 'a' ? 'Announcement' : w === 'd' ? 'Daru' : { konbini: 'Clerk', station: 'Station staff', directions: 'Station staff', cafe: 'Barista', restaurant: 'Staff', hotel: 'Front desk' }[sc.id] || 'Staff';
const ACT = { konbini: 'konbini-scan', station: 'station-whistle', directions: 'station-guide', cafe: 'cafe-latte', restaurant: 'cafe-serve', hotel: 'hotel-key' };
export const pic = id => ACT[id] ? `assets/cast/${ACT[id]}.webp` : 'assets/daru/b/happy.webp';
export const cardPic = id => ART[id] ? `assets/cast/${ART[id]}-happy.webp` : 'assets/daru/b/happy.webp';
const fill = s => s.replace('<svg', '<svg fill="currentColor"');
const wait = ms => new Promise(r => setTimeout(r, ms));
const row = (sc, [w, ja, en], i) => `<div class="msg ${w}" data-i="${i}"><img alt="" src="${face(sc, w)}"><div class="b2"><small>${who(sc, w)}</small><span class="ja" lang="ja">${esc(ja)}</span>${zhOf(ja) ? `<small class="zh" lang="zh-Hans">${esc(zhOf(ja))}</small>` : ''}<small>${esc(en)}</small></div></div>`;

// The same scene on stage: one line at a time, spoken by the person who says it. Tap a line to hear it again. Returns a stop function.
const line3 = (ja, en) => `<span class="ja" lang="ja">${esc(ja)}</span>${zhOf(ja) ? `<span class="zh" lang="zh-Hans">${esc(zhOf(ja))}</span>` : ''}<small>${esc(en)}</small>`;
export const progHtml = sc => `<div class="prog" aria-hidden="true">${sc.lines.map(l => `<i class="${l[0] === 'y' ? 'y' : ''}"></i>`).join('')}</div>`;
export const setProg = (box, i) => box.querySelectorAll('.prog i').forEach((x, k) => { x.classList.toggle('ok', k < i); x.classList.toggle('cur', k === i); });
export function playStage(box, sc, onEnd, auto = true) {
  const first = sc.lines.find(l => l[0] !== 'y') || ['d']; let alive = true, turn = 0;
  box.innerHTML = `<div class="panel stg">${bg(SCENE[sc.id])}<div class="top">${progHtml(sc)}</div><div class="talkcol" aria-live="polite"></div>${figure('meimg', mePic('stand'))}${figure('staff', look(sc, first[0], 'calm'))}</div>`;
  const talk = box.querySelector('.talkcol'), him = box.querySelector('.meimg'), her = box.querySelector('.staff'); standBelow(box.querySelector('.panel'));
  audio.warm(sc.lines.map((_, i) => realClip(sc.id, i).url));
  const show = i => { const [w, ja, en] = sc.lines[i], y = w === 'y'; setProg(box, i);
    if (y) { setPose(him, mePic(mePose(SC.target(ja).ja))); setPose(her, look(sc, first[0], 'calm')); } else { setPose(her, look(sc, w, 'talk')); setPose(him, mePic('listen')); }
    talk.innerHTML = `<button class="bub ${y ? 'me' : 'them'}" aria-label="Hear it again"><small>${who(sc, w)}</small>${line3(ja, en)}${wave([realClip(sc.id, i)], '', 'span')}</button>`; wireWaves(talk);
    return talking(y ? him : her, audio.play(realClip(sc.id, i).url)); };
  const run = async from => { const me = ++turn; for (let i = from; i < sc.lines.length; i++) {
      talk.dataset.i = i; const ok = await show(i); if (!alive || me !== turn) return; if (!ok) { await wait(1500); if (!alive || me !== turn) return; }
      await wait(320); if (!alive || me !== turn) return; }
    setProg(box, sc.lines.length); onEnd?.(); };
  talk.onclick = e => { if (e.target.closest('.bub') && talk.dataset.i) { audio.stop(); run(+talk.dataset.i); } };
  if (auto) run(0);
  return () => { alive = false; turn++; audio.stop(); };
}

export const sceneState = (st, id) => { const p = SC.progress(st, id); return SC.isReady(st, id) ? 'Ready' : p.days.length ? 'One more day' : p.step ? `Step ${p.step + 1}` : 'New'; };
export const sceneCards = st => `<div class="pg">${REAL.map(sc => { const p = SC.progress(st, sc.id), on = SC.isReady(st, sc.id), s = sceneState(st, sc.id); return `<button class="spot scene ${on ? 'lit' : ''}" data-grow data-id="${sc.id}"><span class="fr">${bg(SCENE[sc.id], on ? 'lit' : p.step || p.days.length ? 'on' : 'new')}<span class="chip ${on ? 'ready' : ''}">${on ? '✓ ' : ''}${s}</span></span><b>${esc(sc.title)}</b></button>`; }).join('')}</div>`;

let kill = () => {};
export const leaveScene = () => { kill(); kill = () => {}; };

// getState: the saved state now. onResult(id, step, ok, sec): a step was finished.
export function sceneView(root, id, wanted, { getState, onBack, onResult }) {
  const sc = REAL.find(s => s.id === id); if (!sc) return onBack();
  const mine = sc.lines.filter(l => l[0] === 'y').length; new Image().src = place(SCENE[id]);
  let run = null;
  kill = () => { run?.abort(); audio.stop(); };
  const open = step => {
    kill(); run = new AbortController(); const sig = run.signal, t0 = Date.now();
    const p = SC.progress(getState(), id);
    const done = n => n === 3 ? p.days.length >= SC.READY_DAYS : p.step >= n;
    root.innerHTML = `<div class="bar"><button class="sq x" aria-label="Leave this scene">${fill(I.x)}</button><ol class="steps">${[1, 2, 3].map(n => `<li><button data-n="${n}" class="${done(n) ? 'ok' : ''}" ${n === step ? 'aria-current="step"' : ''}>${done(n) && n !== step ? '✓' : n} ${SC.STEP_NAME[n]}</button></li>`).join('')}</ol></div><div class="sbody"></div>`;
    root.querySelector('.x').onclick = onBack;
    root.querySelectorAll('.steps button').forEach(b => b.onclick = () => open(+b.dataset.n));
    window.scrollTo(0, 0);
    const box = root.querySelector('.sbody'), sec = () => Math.round((Date.now() - t0) / 1000);
    step === 1 ? listen(box, sig, sec) : speak(box, sig, step, sec);
  };

  function listen(box, sig, sec) {
    box.innerHTML = `<div class="stagebox"></div><section class="shead" hidden><h1>${esc(sc.title)}</h1><p>Every line. Tap one to hear it.</p></section><div class="chat" hidden></div>
      <div class="full" hidden>${sc.lines.some(l => isDraft(l[1])) ? '<p class="dn on">Chinese not checked yet. <button class="fm" aria-pressed="false">Flag a wrong line</button></p>' : ''}</div>
      <div class="dock2 sd"><button class="btn soft all" aria-pressed="false">All lines</button><button class="btn play">${fill(I.play)} Listen</button></div>`;
    const chat = box.querySelector('.chat'), dock = box.querySelector('.sd'), fm = box.querySelector('.fm');
    let stop = () => {}, flagging = false; const stage = box.querySelector('.stagebox');
    const intro = () => { stop(); stop = playStage(stage, sc, null, false); stage.querySelector('.talkcol').innerHTML = `<div class="bub them"><b class="tt">${esc(sc.title)}</b><small>Listen all the way through. Next time you take the red-haired side.</small></div>`; };
    const texts = on => { stage.hidden = on; for (const q of ['.shead', '.chat', '.full']) box.querySelector(q).hidden = !on; const b = dock.querySelector('.all'); if (b) { b.textContent = on ? 'Back to the scene' : 'All lines'; b.setAttribute('aria-pressed', on); } window.scrollTo(0, 0); };
    const wireAll = () => { const b = dock.querySelector('.all'); b.onclick = () => { const on = !stage.hidden; stop(); audio.stop(); texts(on); if (!on) intro(); dock.innerHTML = first; dock.querySelector('.play').onclick = play; if (on) { dock.querySelector('.all').textContent = 'Back to the scene'; dock.querySelector('.all').setAttribute('aria-pressed', 'true'); } wireAll(); }; }, first = dock.innerHTML;
    const marks = () => chat.querySelectorAll('.msg').forEach(m => m.classList.toggle('flag', flagged(sc.lines[+m.dataset.i][1])));
    chat.innerHTML = sc.lines.map((l, i) => row(sc, l, i)).join(''); marks();
    chat.onclick = e => { const m = e.target.closest('.msg'); if (!m) return; const i = +m.dataset.i;
      if (flagging) { toggle(sc.lines[i][1]); marks(); return; }
      stop(); audio.unlock(); audio.play(realClip(id, i).url); };
    if (fm) fm.onclick = () => { flagging = !flagging; fm.setAttribute('aria-pressed', flagging); fm.textContent = flagging ? 'Done flagging' : 'Flag a wrong line'; box.classList.toggle('flagging', flagging); };
    sig.addEventListener('abort', () => stop());
    const play = () => { stop(); audio.unlock();
      texts(false); dock.innerHTML = first; dock.querySelector('.play').innerHTML = `${fill(I.play)} Start over`; dock.querySelector('.play').onclick = play; wireAll();
      stop = playStage(stage, sc, () => {
        if (sig.aborted) return; onResult(id, 1, true, sec());
        dock.innerHTML = `<button class="btn soft again">Listen again</button><button class="btn next">Say your lines</button>`;
        dock.querySelector('.again').onclick = play; dock.querySelector('.next').onclick = () => open(2);
      }); };
    intro(); wireAll(); dock.querySelector('.play').onclick = play;
  }

  async function speak(box, sig, step, sec) {
    const blind = step === 3; let good = 0, n = 0, last = null; newRun(); for (const l of sc.lines) if (l[0] !== 'y') for (const p of ['talk', 'calm']) new Image().src = pose(sc, l[0], p);
    audio.warm(sc.lines.map((_, i) => realClip(id, i).url));
    box.innerHTML = `<section class="drill"><div class="panel stg stagep">${bg(SCENE[id])}<div class="burst"></div><div class="top">${progHtml(sc)}</div><div class="talkcol"><div class="theirs"></div><div class="yours"></div></div>${figure('meimg', mePic('stand'))}${figure('staff', look(sc, (sc.lines.find(l => l[0] !== 'y') || ['d'])[0], 'calm'))}</div><div class="foot"></div></section>`;
    standBelow(box.querySelector('.panel')); const img = box.querySelector('.staff'), him = box.querySelector('.meimg'), them0 = box.querySelector('.theirs'), yours = box.querySelector('.yours'), foot = box.querySelector('.foot');
    for (let i = 0; i < sc.lines.length; i++) {
      const [w, ja] = sc.lines[i], theirs = w !== 'y'; setProg(box, i); if (theirs) last = sc.lines[i];
      const L = last || sc.lines.find(l => l[0] !== 'y');
      const them = last ? `<div class="bub them"><small>${who(sc, last[0])}</small><div class="say s" lang="ja">${blind ? '<span class="hid">♪ ♪ ♪</span>' : esc(last[1])}</div>${wave([realClip(id, sc.lines.indexOf(last))], 'again')}</div>` : '';
      setPose(img, look(sc, L[0], theirs ? 'talk' : 'calm')); setPose(him, mePic(theirs ? 'listen' : 'stand')); // the person stays, only the words change
      if (theirs || !them0.innerHTML) { them0.innerHTML = them; wireWaves(them0); }
      const ag = them0.querySelector('.again'); if (ag) ag.onclick = theirs ? null : () => replay(() => talking(img, audio.play(realClip(id, sc.lines.indexOf(L)).url)));
      yours.innerHTML = `${theirs ? '' : `<div class="bub me ask"><small>Your line, in Japanese</small><div class="mean big" lang="zh-Hans">${blind ? '<button class="link hint">Show a hint</button>' : esc(zhOf(ja))}</div></div>`}`;
      foot.innerHTML = `<div class="ans">${resting(theirs ? 'Listen…' : '')}</div>${!theirs && !blind ? lineNote(ja) : ''}`;
      wire(box);
      if (theirs) { const ok = await talking(img, audio.play(realClip(id, i).url)); if (sig.aborted) return; await wait(ok ? 120 : 900); if (sig.aborted) return; continue; }
      n++; let hinted = false;
      const h = box.querySelector('.hint'); if (h) h.onclick = () => { hinted = true; h.replaceWith(zhOf(ja)); };
      const t = SC.target(ja), ans = box.querySelector('.ans'), r = await answer(ans, t, { signal: sig });
      if (sig.aborted) return;
      const ok = r.v === 'good' && !hinted; if (ok) good++;
      const me = box.querySelector('.bub.me'); me.classList.remove('ask'); me.innerHTML = `<small>${ok ? 'You' : 'The line'}</small><div class="say s" lang="ja">${furi(t.ja, ja)}</div>`;
      box.querySelector('.dn')?.remove();
      if (r.v === 'good') { right('b'); setPose(img, look(sc, L[0], 'happy')); setPose(him, mePic(mePose(t.ja))); nod(img); } else oops('b');
      ans.innerHTML = `<div class="result ${r.v === 'good' ? 'good' : 'miss'}"><b>${ok ? 'Right.' : r.v === 'good' ? 'Right, with a hint.' : r.v === 'dunno' ? 'Here it is.' : 'Not quite.'}</b>${r.v === 'miss' && r.heard ? `<div class="small">Heard: <span class="heard" lang="ja">${esc(r.heard)}</span></div>` : ''}</div>`;
      if (r.v !== 'good') { await audio.play(realClip(id, i).url, { rate: .8 }); if (sig.aborted) return; }
      await wait(r.v === 'good' ? 450 : 900); if (sig.aborted) return;
    }
    const ok = SC.passed(good, n), was = SC.isReady(getState(), id); onResult(id, step, ok, sec()); audio.sfx('done', .5);
    const days = SC.progress(getState(), id).days.length, ready = SC.isReady(getState(), id);
    const msg = !ok ? `You need ${Math.ceil(mine * SC.PASS)} of ${mine} on your own to pass. Go again now or tomorrow.` : step === 2 ? 'Next, do it with no text at all.' : ready ? 'This scene is ready for real life.' : days ? 'Pass it once more on another day and it’s ready.' : '';
    if (ready && !was) return lightsOn(box);
    box.innerHTML = `<section class="fin"><h1 lang="ja">${ok ? 'やった！' : 'もういちど'}</h1><div class="hero-img"><img alt="" src="assets/daru/b/${ok ? 'cheer' : 'tease'}.webp"></div>
      <div class="res"><p class="rs"><b>${good} of ${n}</b> lines on your own. ${msg}</p><div class="row two">${ok && step === 2 ? '<button class="btn soft bk">Finish</button><button class="btn nx3">No text</button>' : ok ? '<button class="btn wide bk">Finish</button>' : '<button class="btn soft bk">Finish</button><button class="btn re">Try again</button>'}</div></div></section>`;
    box.querySelector('.bk').onclick = onBack;
    box.querySelector('.nx3')?.addEventListener('click', () => open(3));
    box.querySelector('.re')?.addEventListener('click', () => open(step));
  }
  // The first time a scene is ready, its lights come on.
  function lightsOn(box) {
    const [dark, lit] = lights(id), n = SC.readyCount(getState());
    root.querySelector('.bar')?.remove();
    box.innerHTML = `<section class="night"><div class="nt"><img class="bg" alt="" src="${dark}"><img class="bg lit" alt="" src="${lit}"><h1 lang="ja">やった！</h1><img class="p flip" alt="" src="${mePic('glad').src}"><img class="p rt" alt="" src="assets/daru/b/happy.webp"></div>
      <div class="res fin"><h2>${esc(sc.title)} is ready for real life</h2><div class="lit-n rs">${wins(n - 1, REAL.length)}<span>${n} of ${REAL.length} places lit</span></div><button class="btn wide bk">Finish</button></div></section>`;
    box.querySelector('.bk').onclick = onBack; const im = box.querySelector('.lit');
    const go = () => { box.querySelector('.night')?.classList.add('go'); setTimeout(() => box.querySelectorAll('.wins i')[n - 1]?.classList.add('on'), 900); };
    (im.decode ? im.decode() : Promise.resolve()).then(() => setTimeout(go, 350), go);
  }
  open([1, 2, 3].includes(wanted) ? wanted : SC.nextStep(getState(), id));
}
