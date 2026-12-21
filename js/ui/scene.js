// Realistic scenes: listen to the whole conversation at real speed, or practise your side out loud.
import * as audio from '../io/audio.js';
import { realClip } from '../io/voice.js';
import { REAL } from '../data/real.js';
import { answer } from './speak.js';
import { cheer, oops } from './fx.js';
import { I, esc } from './icons.js';

const ART = { konbini: 'konbini', station: 'station', directions: 'station', cafe: 'cafe', restaurant: 'cafe', hotel: 'hotel', smalltalk: null };
export const face = (sc, w) => w === 'y' ? 'assets/cast/me-calm.webp' : w === 'd' || !ART[sc.id] ? 'assets/daru/b/happy.webp' : w === 'a' ? 'assets/cast/station-guide.webp' : `assets/cast/${ART[sc.id]}-calm.webp`;
const who = (sc, w) => w === 'y' ? 'You' : w === 'a' ? 'Announcement' : w === 'd' ? 'Daru' : { konbini: 'Clerk', station: 'Station staff', directions: 'Station staff', cafe: 'Barista', restaurant: 'Staff', hotel: 'Front desk' }[sc.id] || 'Staff';
const row = (sc, [w, ja, en], i, hide = false) => `<div class="msg ${w}" data-i="${i}"><img alt="" src="${face(sc, w)}"><div class="b"><small>${who(sc, w)}</small><span class="ja" lang="ja">${hide ? '…' : esc(ja)}</span><small>${esc(en)}</small></div></div>`;

// Plays the whole scene; returns a stop function.
export function playScene(box, sc) {
  box.innerHTML = sc.lines.map((l, i) => row(sc, l, i)).join('');
  let alive = true;
  (async () => {
    for (let i = 0; i < sc.lines.length && alive; i++) {
      const el = box.querySelector(`[data-i="${i}"]`); el.classList.add('on'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const ok = await audio.play(realClip(sc.id, i).url); el.classList.remove('on'); if (!ok) break;
      await new Promise(r => setTimeout(r, 300));
    }
  })();
  return () => { alive = false; audio.stop(); };
}

export function sceneList(root, onOpen) {
  root.innerHTML = `<section class="stage"><p class="kicker">Real Japan, real speed</p><h1>Scenes</h1><p class="line">Hear how it really goes, then take your side of the conversation.</p><img class="daru" alt="" src="assets/daru/b/go.webp"></section>
    <section class="sheet"><div class="scenes">${REAL.map(sc => `<button class="scene" data-id="${sc.id}"><b>${esc(sc.title)}</b><small>${sc.lines.length} lines</small><img alt="" src="${face(sc, 's')}"></button>`).join('')}</div></section>`;
  root.querySelectorAll('.scene').forEach(b => b.onclick = () => onOpen(b.dataset.id));
}

export function sceneView(root, id, { onBack, onPracticed }) {
  const sc = REAL.find(s => s.id === id); if (!sc) return onBack();
  root.innerHTML = `<section class="stage"><div class="top"><button class="x" aria-label="Back to scenes">${I.x}</button><span class="kicker">Scene</span></div><h1>${esc(sc.title)}</h1><img class="daru" alt="" src="${face(sc, 's')}"></section>
    <section class="sheet"><div class="row" style="margin-bottom:1rem"><button class="btn listen">${I.play.replace('<svg', '<svg width="18" height="18" fill="currentColor"')} Listen</button><button class="btn soft practice">${I.mic.replace('<svg', '<svg width="18" height="18"')} Practise my lines</button></div><div class="chat"></div></section>`;
  const chat = root.querySelector('.chat'); let stop = () => {};
  chat.innerHTML = sc.lines.map((l, i) => row(sc, l, i)).join('');
  root.querySelector('.x').onclick = () => { stop(); alive = false; onBack(); };
  root.querySelector('.listen').onclick = () => { stop(); audio.unlock(); stop = playScene(chat, sc); };
  let alive = true;
  root.querySelector('.practice').onclick = async () => {
    stop(); audio.unlock(); alive = true; stop = () => { alive = false; audio.stop(); };
    chat.innerHTML = ''; let good = 0, mine = 0;
    for (let i = 0; i < sc.lines.length && alive; i++) {
      const [w, ja, en] = sc.lines[i];
      chat.insertAdjacentHTML('beforeend', row(sc, sc.lines[i], i, w === 'y'));
      const el = chat.querySelector(`[data-i="${i}"]`); el.scrollIntoView({ block: 'end', behavior: 'smooth' });
      if (w !== 'y') { el.classList.add('on'); await audio.play(realClip(sc.id, i).url); el.classList.remove('on'); await new Promise(r => setTimeout(r, 250)); continue; }
      mine++; el.classList.add('on');
      const box = document.createElement('div'); box.className = 'card'; el.after(box);
      const r = await answer(box, { ja }, { auto: true }); if (!alive) return;
      el.querySelector('.ja').textContent = ja; el.classList.remove('on'); box.remove();
      if (r.v === 'good') { good++; cheer('b'); } else { oops('b'); }
      await audio.play(realClip(sc.id, i).url);
    }
    if (alive) { chat.insertAdjacentHTML('beforeend', `<p class="note fade">${good} of ${mine} of your lines right. ${good === mine ? 'Perfect!' : 'Try it again any time.'}</p>`); onPracticed?.(id, good, mine); }
  };
}
