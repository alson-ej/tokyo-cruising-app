// Which recording says a line. you: にせ (assets/me), daru: かりん (packed assets/vox), staff roles (assets/staff),
// kana readings (packed assets/vox). Returns [{url, seg}] or [].
import { VOXD, VOXK, VOXS } from '../data/vox.js';
import { ME, STAFF } from '../data/clips.js';
import { key } from '../core/kana.js';
export const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, '0'); };
const packed = (map, k) => { const v = map[k] && VOXS[map[k]]; return v ? { url: `assets/vox/s${v[0]}.mp3`, seg: [v[1], v[2]] } : null; };
function one(k, who) {
  if (who === 'kana') return packed(VOXK, k);
  if (who === 'daru') return packed(VOXD, k) || (ME.has(k) ? { url: `assets/me/${hash(k)}.mp3` } : null);
  if (who && who !== 'you' && STAFF.has(k)) return { url: `assets/staff/${hash(k)}.mp3` };
  return ME.has(k) ? { url: `assets/me/${hash(k)}.mp3` } : packed(VOXD, k);
}
// Surprise questions, and his answers to them that aren't said anywhere else. show: the text with {漢字|かな}.
export const askClip = q => ({ url: q.real ? `assets/real/${q.real}.mp3` : `assets/ask/${hash(q.who + q.q)}.mp3` });
export const sayClips = a => { const c = clips(a.ja); return c.length ? c : [{ url: `assets/ask/${hash('y' + a.show)}.mp3` }]; };
// Daru's trip lines with no packed clip: the same sentences, read by Daru in the Small-talk scene (real speed).
const DARU_REAL = { 'どちらから きましたか': 'assets/real/smalltalk-01.mp3', 'にほんごが じょうずですね': 'assets/real/smalltalk-03.mp3' };
export function clips(text, who = 'you') {
  if (who === 'daru' && DARU_REAL[text]) return [{ url: DARU_REAL[text] }];
  const whole = one(key(text), who); if (whole) return [whole];
  const parts = String(text ?? '').split(/[。！？!?、]+/).map(key).filter(Boolean).map(k => one(k, who));
  return parts.length && parts.every(Boolean) ? parts : [];
}
// A re-recorded scene line gets a new file name, because phones keep the old sound.
const REDONE = { 'smalltalk-02': 'smalltalk-02b' };
export const realClip = (id, i) => { const n = `${id}-${String(i + 1).padStart(2, '0')}`; return { url: `assets/real/${REDONE[n] || n}.mp3` }; };
