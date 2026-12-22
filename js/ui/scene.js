// Realistic scenes: listen to the whole conversation at real speed, or practise your side out loud.
import * as audio from '../io/audio.js';
import { realClip } from '../io/voice.js';
import { REAL } from '../data/real.js';
import { WORDS, LINES } from '../data/zh.js';
import { answer } from './speak.js';
import { cheer, oops } from './fx.js';
import { I, esc } from './icons.js';

const ART = { konbini: 'konbini', station: 'station', directions: 'station', cafe: 'cafe', restaurant: 'cafe', hotel: 'hotel', smalltalk: null };
export const face = (sc, w) => w === 'y' ? 'assets/cast/me-calm.webp' : w === 'd' || !ART[sc.id] ? 'assets/daru/b/happy.webp' : w === 'a' ? 'assets/cast/station-guide.webp' : `assets/cast/${ART[sc.id]}-calm.webp`;
const who = (sc, w) => w === 'y' ? 'You' : w === 'a' ? 'Announcement' : w === 'd' ? 'Daru' : { konbini: 'Clerk', station: 'Station staff', directions: 'Station staff', cafe: 'Barista', restaurant: 'Staff', hotel: 'Front desk' }[sc.id] || 'Staff';
const ACT = { konbini: 'konbini-scan', station: 'station-whistle', directions: 'station-guide', cafe: 'cafe-latte', restaurant: 'cafe-serve', hotel: 'hotel-key' };
const pic = sc => ACT[sc.id] ? `assets/cast/${ACT[sc.id]}.webp` : 'assets/daru/b/happy.webp';
// Chinese under the English; hidden on your own lines in practice so it doesn't give the answer away.
const zhHtml = ja => {
  const zh = WORDS[ja]?.zh || LINES[ja]?.zh; if (!zh) return '';
  const draft = !WORDS[ja]?.zh && LINES[ja]?.src === 'draft';
  return `<small lang="zh-Hans">${esc(zh)}${draft ? '<span class="badge draft" title="Drafted, not yet checked by a native speaker">DRAFT</span>' : ''}</small>`;
};
const row = (sc, [w, ja, en], i, hide = false) => `<div class="msg ${w}" data-i="${i}"><img alt="" src="${face(sc, w)}"><div class="b2"><small>${who(sc, w)}</small><span class="ja" lang="ja">${hide ? '…' : esc(ja)}</span><small>${esc(en)}</small>${hide ? '' : zhHtml(ja)}</div></div>`;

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
  root.innerHTML = `<section class="head"><div class="kata" lang="ja" aria-hidden="true">リアル</div><p>Real Japan, real speed. Listen, then take your side.</p><img alt="" src="assets/daru/b/go.webp"></section>
    <div class="scenes">${REAL.map(sc => `<button class="scene" data-id="${sc.id}"><b>${esc(sc.title)}</b><small>${sc.lines.length} lines</small><img alt="" src="${pic(sc)}"></button>`).join('')}</div>`;
  root.querySelectorAll('.scene').forEach(b => b.onclick = () => onOpen(b.dataset.id));
}

export function sceneView(root, id, { onBack, onPracticed }) {
  const sc = REAL.find(s => s.id === id); if (!sc) return onBack();
  root.innerHTML = `<section class="head withx y"><button class="sq x" aria-label="Back to scenes">${I.x.replace('<svg', '<svg fill="currentColor"')}</button><div class="kata">${esc(sc.title)}</div><img alt="" src="${pic(sc)}"></section>
    <div class="chatbar"><button class="btn listen">${I.play.replace('<svg', '<svg fill="currentColor"')} Listen</button><button class="btn soft practice">${I.mic} Practise</button></div><div class="chat"></div>`;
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
      const wrapBox = document.createElement('div'); wrapBox.className = 'mine'; wrapBox.innerHTML = '<div class="ans"></div>'; el.after(wrapBox); const box = wrapBox.firstChild; wrapBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const r = await answer(box, { ja }, { auto: true }); if (!alive) return;
      el.querySelector('.ja').textContent = ja; el.classList.remove('on'); wrapBox.remove();
      if (r.v === 'good') { good++; cheer('b'); } else { oops('b'); }
      await audio.play(realClip(sc.id, i).url);
    }
    if (alive) { chat.insertAdjacentHTML('beforeend', `<p class="donote fade">${good} of ${mine} of your lines right. ${good === mine ? 'Perfect!' : 'Try it again any time.'}</p>`); onPracticed?.(id, good, mine); }
  };
}
