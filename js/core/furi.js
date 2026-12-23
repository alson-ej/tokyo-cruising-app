// Lay a kanji line over its kana: [[{base, rt}]], one inner list per spoken chunk (the spaces in the kana).
// Returns null when the two don't line up.
import { hira } from './kana.js';
const KANJI = /[一-龯々〆]/, SKIP = /[\s、。！？!?・]/g;
export function align(ja, kj) {
  const units = String(ja).trim().split(/\s+/), kana = units.join('').replace(SKIP, '');
  const parts = String(kj).replace(SKIP, '').match(/[一-龯々〆]+|[^一-龯々〆]+/g) || [];
  if (!parts.length) return null;
  const rx = new RegExp('^' + parts.map(p => KANJI.test(p) ? '(.+?)' : '(' + hira(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')').join('') + '$');
  const m = hira(kana).match(rx); if (!m) return null;
  const cuts = new Set(); let c = 0; for (const u of units) { c += u.replace(SKIP, '').length; cuts.add(c); }
  const out = [[]]; let at = 0;
  parts.forEach((p, i) => {
    const n = m[i + 1].length;
    if (KANJI.test(p)) { out.at(-1).push({ base: p, rt: kana.slice(at, at + n) }); at += n; if (cuts.has(at) && i < parts.length - 1) out.push([]); return; }
    let buf = '';
    [...p].forEach((ch, k) => { buf += ch; at++; if (cuts.has(at)) { out.at(-1).push({ base: buf, rt: '' }); buf = ''; if (i < parts.length - 1 || k < p.length - 1) out.push([]); } });
    if (buf) out.at(-1).push({ base: buf, rt: '' });
  });
  return out.filter(u => u.length);
}
