// The learner's progress, and the pure rules that change it.
import { day, addDays, daysBetween } from './dates.js';
import { newCard, review, isKnown, dueCards } from './srs.js';
import { planDay } from './plan.js';
import { nextParts, tripPart, lessonPart, earPart, nextEar, kanaPart, kanaCheck, nextKana } from './course.js';
import { nextScene } from './scenes.js';
import { unlocked, saveAsks, ASK_N } from './ask.js';
import { TRIP_END } from './dates.js';

export const fresh = () => ({ v: 3, name: 'Daru', avatar: 0, music: true, typing: false, look: 'auto', backup: '', path: '', prog: { trip: {}, lesson: {}, kana: {} }, sceneSteps: {}, asks: {}, flags: {}, cards: {}, log: {}, save: null });
export function migrate(s) {
  const f = fresh(); if (!s || typeof s !== 'object') return f;
  // Older versions logged a part you left early as 'none'; that isn't a finished part.
  const log = Object.fromEntries(Object.entries(s.log || {}).map(([d, l]) => [d, l?.done?.includes('none') ? { ...l, done: l.done.filter(x => x !== 'none') } : l]));
  // Anyone who studied before there were two paths was on the Tokyo one. Scenes practised then count as listened to.
  const studied = Object.keys(s.cards || {}).length || Object.keys(s.scenes || {}).length || Object.values(log).some(l => l?.done?.length);
  const sceneSteps = { ...(s.sceneSteps || {}) };
  for (const id of Object.keys(s.scenes || {})) sceneSteps[id] ??= { step: 1, days: [], last: '' };
  return { ...f, ...s, path: s.path || (studied ? 'trip' : ''), prog: { trip: { ...(s.prog?.trip || {}) }, lesson: { ...(s.prog?.lesson || {}) }, kana: { ...(s.prog?.kana || {}) } }, sceneSteps, asks: { ...(s.asks || {}) }, flags: { ...(s.flags || {}) }, cards: { ...(s.cards || {}) }, log };
}
const today = () => day();
export const dayLog = (s, d = today()) => s.log[d] || { newIds: [], done: [], sec: 0, plan: null };

export const partKey = p => p.kind === 'trip' || p.kind === 'lesson' || p.kind === 'kana' ? `${p.kind}:${p.unit}:${p.node}` : p.kind === 'scene' ? `scene:${p.scene}` : p.kind;
export const makePart = ref => ref.kind === 'trip' ? (ref.ear ? earPart : tripPart)(ref.unit, ref.node, ref.span) : ref.kind === 'kana' ? kanaPart(ref.unit) : ref.kind === 'kcheck' ? kanaCheck(ref.unit) : ref.kind === 'lesson' ? lessonPart(ref.unit, ref.node, ref.span) : null;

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
  const overdue = dueCards(s.cards, d, Infinity).length;
  const ref = p => ({ unit: p.unit, node: p.node, ...(p.span > 1 ? { span: p.span, half: ref((p.kind === 'trip' ? tripPart : lessonPart)(p.unit, p.node)) } : {}), newWords: p.newWords, patterns: p.patterns, title: p.title, sub: p.sub, ...(p.ear ? { ear: true } : {}) });
  const zero = s.path === 'zero', kana = zero ? nextKana(s.prog.kana) : null;
  const plan = planDay({ path: s.path, kanaNext: kana && ref(kana), sceneNext: zero ? null : nextScene(s, d), yesterday: y.map(c => c.id), tripNext: (zero ? nextEar(s.prog.trip) : nextParts('trip', s.prog.trip, 6, 2)).map(ref), lessonNext: nextParts('lesson', s.prog.lesson, 6, 2).map(ref), due, overdue, asks: !zero && d <= TRIP_END && unlocked(s.prog.trip).length >= ASK_N }, d)
    .map(x => x.kind === 'recall' ? { kind: 'recall', min: x.min, title: "Yesterday's words", sub: `${y.length} to say from memory` }
      : x.kind === 'review' ? x.held ? { kind: 'review', held: true, min: x.min, title: 'Catch-up round', sub: 'Old words first, new ones after' } : { kind: 'review', min: x.min, title: 'Mixed round', sub: 'Everything once more, from memory' }
      : x.kind === 'ask' ? { ...x, title: 'Surprise questions', sub: 'Staff ask, you answer. No text.' }
      : x.kind === 'kcheck' ? { ...x, title: 'Quick check', sub: 'Today’s sounds again' } : x);
  return plan;
}
export const withPlan = (s, plan, d = today()) => ({ ...s, log: { ...s.log, [d]: { ...dayLog(s, d), plan } } });

// Items for a recall or review part.
export function recallItems(s, kind, d = today()) {
  const y = yesterdayItems(s, d);
  if (kind === 'recall') return y;
  const yIds = new Set(y.map(c => c.id));
  const due = dueCards(s.cards, d).filter(c => !yIds.has(c.id)), have = new Set(due.map(c => c.id));
  // The end of the day also asks today's new words once more (kana has its own quick check).
  return [...due, ...dayLog(s, d).newIds.map(id => s.cards[id]).filter(c => c && c.type !== 'kana' && !have.has(c.id))];
}
// A few words already due for review, woven between a part's new ones.
export function mixItems(s, part, d = today()) {
  const y = new Set(yesterdayItems(s, d).map(c => c.id)), now = new Set((part.learn || []).filter(Boolean).map(x => x.id));
  return dueCards(s.cards, d, 99).filter(c => c.type !== 'kana' && !y.has(c.id) && !now.has(c.id)).slice(0, part.learn.length > 3 ? 3 : 2).map(c => ({ ...c, isNew: false }));
}
// After a part: cards for new items (help needed → due tomorrow either way), grades for reviewed ones, progress.
export function finish(s, ref, part, results, sec, d = today()) {
  const cards = { ...s.cards }, log = dayLog(s, d), newIds = [...log.newIds];
  for (const r of results) {
    const id = r.item.id; if (!id) continue;
    if (r.item.isNew && !cards[id]) { cards[id] = { ...newCard(r.item, r.item.type, d), id, days: r.firstTry ? [d] : [] }; newIds.push(id); }
    // Said again on the day it was learned: it still comes back tomorrow.
    else if (cards[id] && r.firstTry && newIds.includes(id)) cards[id] = { ...cards[id], days: [...new Set([...cards[id].days, d])] };
    else if (cards[id]) cards[id] = review(cards[id], r.firstTry, d);
  }
  const prog = { trip: { ...s.prog.trip }, lesson: { ...s.prog.lesson }, kana: { ...(s.prog.kana || {}) } };
  if (ref.kind === 'trip' || ref.kind === 'lesson' || ref.kind === 'kana') { const b = prog[ref.kind]; if ((b[ref.unit] || 0) === ref.node) b[ref.unit] = ref.node + (ref.span || 1); }
  const done = ref.kind === 'none' ? log.done : [...new Set([...log.done, partKey(ref)])]; // 'none': left early
  return { ...s, cards, prog, asks: saveAsks(s.asks, results, d), save: null, log: { ...s.log, [d]: { ...log, newIds, done, sec: log.sec + sec } } };
}
// Time to copy a backup: a week of study since the last one, or since the first day.
export const BACKUP_DAYS = 7;
export function backupDue(s, d = today()) {
  const since = s.backup || Object.keys(s.log).filter(k => s.log[k]?.done?.length).sort()[0];
  return !!since && daysBetween(since, d) >= BACKUP_DAYS;
}
export function counts(s) {
  const cs = Object.values(s.cards);
  return { known: cs.filter(isKnown).length, learning: cs.filter(c => !isKnown(c)).length, byType: t => cs.filter(c => c.type === t && isKnown(c)).length };
}
export { isKnown };
