// Japanese text on screen: kanji with small kana above, and spoken chunks that never split mid-word.
import { align } from '../core/furi.js';
import { plain } from '../core/course.js';
import { WORDS, LINES } from '../data/zh.js';
import { esc } from './icons.js';
const KANJI = /[一-龯々]/;
const unit = h => `<span class="u">${h}</span>`;
export function furi(ja, kj = '') {
  const k = plain(kj || ''), a = k && KANJI.test(k) ? align(ja, k) : null;
  if (a) return a.map(u => unit(u.map(x => x.rt ? `<ruby>${esc(x.base)}<rt>${esc(x.rt)}</rt></ruby>` : esc(x.base)).join(''))).join('');
  if (k && KANJI.test(k)) return esc(k);
  return String(ja).trim().split(/\s+/).map(u => unit(esc(u))).join('');
}
// The longest chunk, so big text can be sized to fit its box.
export const longest = ja => Math.max(...String(ja).trim().split(/\s+/).map(u => u.length));
export const zhOf = ja => WORDS[ja]?.zh || LINES[ja]?.zh || '';
export const isDraft = ja => !WORDS[ja]?.zh && LINES[ja]?.src === 'draft';
