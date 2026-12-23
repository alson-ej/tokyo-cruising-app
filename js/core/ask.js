// Surprise questions: which five to ask, and what counts as a right answer.
import { ASKS } from '../data/surprise.js';
import { daysBetween } from './dates.js';
import { tripChunks } from './course.js';
export const ASK_N = 5;
export const kanji = t => t.replace(/\{([^|}]+)\|[^}]+\}/g, '$1'), kana = t => t.replace(/\{[^|}]+\|([^}]+)\}/g, '$1');
const ROLE = { k: 'konbini', c: 'cafe', s: 'station', h: 'hotel', d: 'daru' }, PLACE = { k: 'At the register', c: 'Restaurant', s: 'Station', h: 'Hotel front desk', d: 'On the street' };
const form = t => ({ ja: kana(t), kj: kanji(t), show: t });
// “はい、お願いします” also works without the はい, and a plain はい or いいえ is an answer too.
const loose = a => { const m = /^(はい|いいえ)、(.+)$/.exec(a); return m ? [a, m[2], m[1]] : /^[SML]/.test(a) ? [a, { S: 'エス', M: 'エム', L: 'エル' }[a[0]] + a.slice(1)] : [a]; };
export const ask = ([id, w, unit, q, zh, answers, real, src, place]) => {
  const all = [...new Set([...answers, ...answers.flatMap(loose)])].map(form);
  return { id: 'ask:' + id, ask: id, who: w, role: ROLE[w], place: place || PLACE[w], unit, q, zh, real, src, answers: answers.map(form), reply: { ...all[0], also: all.slice(1) } };
};
export const QUESTIONS = ASKS.map(ask);
export const unlocked = prog => QUESTIONS.filter(q => (prog?.[q.unit] || 0) >= tripChunks(q.unit));
// Missed ones first (three at most, never again the same day), then new ones, then the ones not asked for longest.
export function pickAsks(st, today, rand = Math.random, n = ASK_N) {
  const seen = st.asks || {}, all = unlocked(st.prog.trip).map(q => ({ q, s: seen[q.ask], r: rand() })).sort((a, b) => a.r - b.r);
  const miss = all.filter(x => x.s && !x.s.ok && x.s.last < today).slice(0, 3), fresh = all.filter(x => !x.s);
  const rest = all.filter(x => x.s && !miss.includes(x)).sort((a, b) => daysBetween(b.s.last, a.s.last) || a.r - b.r);
  return [...miss, ...fresh, ...rest].slice(0, n).sort((a, b) => a.r - b.r).map(x => x.q);
}
export const askPart = (st, today, rand) => ({ title: 'Surprise questions', tip: null, learn: [], build: [], listen: [], ask: pickAsks(st, today, rand), scene: null, plain: true });
export function saveAsks(asks, results, today) {
  const out = { ...(asks || {}) };
  for (const r of results) if (r.item.ask) out[r.item.ask] = { n: (out[r.item.ask]?.n || 0) + 1, ok: r.firstTry, last: today };
  return out;
}
