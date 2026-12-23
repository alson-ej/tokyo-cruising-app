// The zero path's map: one train line, kana first, then everyday words and the lessons.
import { KANA, kanaSet } from '../data/kana.js';
import { PACKS } from '../data/lessons.js';
import { EAR, LESSON_UNITS, tripChunks, lessonChunks } from '../core/course.js';
import { esc } from './icons.js';
export function lineMap(st) {
  const P = st.prog, stop = (kind, id, t, sub, d, of, cur) => { const s = d >= of ? 'on' : d ? 'half' : ''; return `<li class="${s} ${cur ? 'cur' : ''}"><button data-go="${kind}:${id}"><i aria-hidden="true">${d >= of ? '✓' : ''}</i><b>${esc(t)}</b><small lang="${kind === 'kana' ? 'ja' : 'en'}">${esc(sub)}</small></button></li>`; };
  const line = (h, items) => { let seen = false; return `<h3>${h}</h3><ol class="line">${items.map(x => { const cur = !seen && x[4] < x[5]; if (cur) seen = true; return stop(...x, cur); }).join('')}</ol>`; };
  const n = (d, of) => d >= of ? 'Done' : d ? `${d} of ${of} parts` : `${of} parts`;
  return line('Kana', KANA.map(k => ['kana', k.id, k.title, kanaSet(k).slice(0, k.id === 'K7' ? 3 : 5).join(' '), P.kana[k.id] ? 1 : 0, 1]))
    + line('Say it by ear', EAR.map(([u, t]) => ['ear', u, t, n(P.trip[u] || 0, tripChunks(u)), P.trip[u] || 0, tripChunks(u)]))
    + line('Lessons', LESSON_UNITS.map(u => ['lesson', u, PACKS[u].title, n(P.lesson[u] || 0, lessonChunks(u)), P.lesson[u] || 0, lessonChunks(u)]));
}
