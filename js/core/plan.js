// The day. Tokyo path: yesterday's recall, one scene step, then trip and lesson parts (70/30 until the trip ends).
// Zero path: yesterday's recall, one kana lesson, three spoken words, a quick kana check; lessons once kana is done.
// At most 6 new words and 2 new patterns, about 25 minutes. Reviews fill in after.
import { TRIP_END } from './dates.js';
export const NEW_WORDS = 6, NEW_PATTERNS = 2, TARGET = 25, MAX = 60;
export function planDay(st, today) {
  const out = []; let words = 0, pats = 0, min = 0;
  const add = x => { out.push(x); min += x.min; };
  const recallMin = n => Math.max(2, Math.round(n * 0.3));
  if (st.yesterday?.length) add({ kind: 'recall', min: recallMin(st.yesterday.length), items: st.yesterday });
  const trips = [...(st.tripNext || [])], lessons = [...(st.lessonNext || [])];
  const fits = x => words + (x.newWords || 0) <= NEW_WORDS && pats + (x.patterns || 0) <= NEW_PATTERNS;
  const take = list => { if (!list.length || !fits(list[0])) return false; const x = list.shift(); // parts stay in order
    words += x.newWords || 0; pats += x.patterns || 0; add({ min: 6, ...x, kind: list === trips ? 'trip' : 'lesson' }); return true; };
  if (st.path === 'zero') {
    if (st.kanaNext) add({ min: 8, ...st.kanaNext, kind: 'kana' });
    take(trips);
    if (st.kanaNext) add({ kind: 'kcheck', unit: st.kanaNext.unit, min: 3 });
    else while (take(lessons)) { /* fill up to the word cap */ }
  } else {
    if (st.sceneNext) add(st.sceneNext);
    const before = today <= TRIP_END; let n = 0;
    while (min < TARGET - 2 && (trips.length || lessons.length)) {
      const wantTrip = before ? (n % 10) < 7 : (n % 10) >= 7; n++;
      if (!(wantTrip ? take(trips) || take(lessons) : take(lessons) || take(trips))) break;
    }
  }
  if (st.due) add({ kind: 'review', min: Math.max(1, Math.round(st.due * 0.4)) });
  return out;
}
