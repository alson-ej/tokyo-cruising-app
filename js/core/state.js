// The learner's progress, and the pure rules that change it.
import { day, addDays } from './dates.js';
import { newCard, review, isKnown, dueCards } from './srs.js';
import { planDay } from './plan.js';
import { nextParts, tripPart, lessonPart } from './course.js';

export const fresh = () => ({ v: 3, name: 'Daru', avatar: 0, music: true, typing: false, prog: { trip: {}, lesson: {} }, cards: {}, log: {}, save: null });
export function migrate(s) {
  const f = fresh(); if (!s || typeof s !== 'object') return f;
  return { ...f, ...s, prog: { trip: { ...(s.prog?.trip || {}) }, lesson: { ...(s.prog?.lesson || {}) } }, cards: { ...(s.cards || {}) }, log: { ...(s.log || {}) } };
}
const today = () => day();
export const dayLog = (s, d = today()) => s.log[d] || { newIds: [], done: [], sec: 0, plan: null };

export const partKey = p => p.kind === 'trip' || p.kind === 'lesson' ? `${p.kind}:${p.unit}:${p.node}` : p.kind;
export const makePart = ref => ref.kind === 'trip' ? tripPart(ref.unit, ref.node) : ref.kind === 'lesson' ? lessonPart(ref.unit, ref.node) : null;

// Yesterday's new items not yet recalled today.
export function yesterdayItems(s, d = today()) {
  const y = s.log[addDays(d, -1)]; if (!y) return [];
  return y.newIds.map(id => s.cards[id]).filter(c => c && !c.days.includes(d));
}
// Today's plan, fixed once made so it doesn't jump around.
export function todayPlan(s, d = today()) {
  const log = dayLog(s, d);
  if (log.plan) return log.plan;
  const y = yesterdayItems(s, d), yIds = new Set(y.map(c => c.id));
  const due = dueCards(s.cards, d).filter(c => !yIds.has(c.id)).length;
  const ref = p => ({ unit: p.unit, node: p.node, newWords: p.newWords, patterns: p.patterns, title: p.title, sub: p.sub });
  const plan = planDay({ yesterday: y.map(c => c.id), tripNext: nextParts('trip', s.prog.trip).map(ref), lessonNext: nextParts('lesson', s.prog.lesson).map(ref), due }, d)
    .map(x => x.kind === 'recall' ? { kind: 'recall', min: x.min, title: "Yesterday's words", sub: `${y.length} to say from memory` }
      : x.kind === 'review' ? { kind: 'review', min: x.min, title: 'Reviews', sub: `${due} due today` } : x);
  return plan;
}
export const withPlan = (s, plan, d = today()) => ({ ...s, log: { ...s.log, [d]: { ...dayLog(s, d), plan } } });

// Items for a recall or review part.
export function recallItems(s, kind, d = today()) {
  const y = yesterdayItems(s, d);
  if (kind === 'recall') return y;
  const yIds = new Set(y.map(c => c.id));
  return dueCards(s.cards, d).filter(c => !yIds.has(c.id));
}
// After a part: cards for new items (help needed → due tomorrow either way), grades for reviewed ones, progress.
export function finish(s, ref, part, results, sec, d = today()) {
  const cards = { ...s.cards }, log = dayLog(s, d), newIds = [...log.newIds];
  for (const r of results) {
    const id = r.item.id; if (!id) continue;
    if (r.item.isNew && !cards[id]) { cards[id] = { ...newCard(r.item, r.item.type, d), id, days: r.firstTry ? [d] : [] }; newIds.push(id); }
    else if (cards[id]) cards[id] = review(cards[id], r.firstTry, d);
  }
  const prog = { trip: { ...s.prog.trip }, lesson: { ...s.prog.lesson } };
  if (ref.kind === 'trip' || ref.kind === 'lesson') { const b = prog[ref.kind]; if ((b[ref.unit] || 0) === ref.node) b[ref.unit] = ref.node + 1; }
  const done = [...new Set([...log.done, partKey(ref)])];
  return { ...s, cards, prog, save: null, log: { ...s.log, [d]: { ...log, newIds, done, sec: log.sec + sec } } };
}
export function counts(s) {
  const cs = Object.values(s.cards);
  return { known: cs.filter(isKnown).length, learning: cs.filter(c => !isKnown(c)).length, byType: t => cs.filter(c => c.type === t && isKnown(c)).length };
}
export { isKnown };
