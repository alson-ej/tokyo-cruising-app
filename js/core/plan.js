// The day. Tokyo path: yesterday's recall, one scene step, then trip and lesson parts (70/30 until the trip ends).
// Zero path: yesterday's recall, one kana lesson, three spoken words, a quick kana check; lessons once kana is done.
// At most 6 new words and 2 new patterns, about 25 minutes. The day ends with a mixed round: today's new words and what is due.
import { TRIP_END } from './dates.js';
// With more than HOLD words due, a day has no new words: only recall, a scene and the round of old ones.
export const HOLD = 30;
export const NEW_WORDS = 6, NEW_PATTERNS = 2, TARGET = 25, MAX = 60;
export function planDay(st, today) {
  const out = []; let words = 0, pats = 0, min = 0;
  const add = x => { out.push(x); min += x.min; };
  const recallMin = n => Math.max(2, Math.round(n * 0.3));
  if (st.yesterday?.length) add({ kind: 'recall', min: recallMin(st.yesterday.length), items: st.yesterday });
  const held = (st.overdue || 0) > HOLD, trips = held ? [] : [...(st.tripNext || [])], lessons = held ? [] : [...(st.lessonNext || [])], kana = held ? null : st.kanaNext;
  const fits = x => words + (x.newWords || 0) <= NEW_WORDS && pats + (x.patterns || 0) <= NEW_PATTERNS;
  const take = list => { const x = list[0] && [list[0], list[0].half].find(y => y && fits(y)); if (!x) return false; list.shift(); // parts stay in order; a six-word part can be halved to fit
    words += x.newWords || 0; pats += x.patterns || 0; add({ min: x.newWords > 3 ? 7 : 4, ...x, half: undefined, kind: list === trips ? 'trip' : 'lesson' }); return true; };
  if (st.path === 'zero') {
    if (kana) add({ min: 8, ...kana, kind: 'kana' });
    take(trips);
    if (kana) add({ kind: 'kcheck', unit: kana.unit, min: 3 });
    else while (take(lessons)) { /* fill up to the word cap */ }
  } else {
    if (st.sceneNext) add(st.sceneNext);
    const before = today <= TRIP_END; let n = 0;
    while (min < TARGET - 2 && (trips.length || lessons.length)) {
      const wantTrip = before ? (n % 10) < 7 : (n % 10) >= 7; n++;
      if (!(wantTrip ? take(trips) || take(lessons) : take(lessons) || take(trips))) break;
    }
  }
  if (st.asks && !held) add({ kind: 'ask', min: 3 }); // five surprise questions, on top of the day's words
  const last = (st.due || 0) + words;
  if (last) add({ kind: 'review', ...(held ? { held } : {}), min: Math.max(1, Math.round(last * 0.25)) });
  return out;
}
