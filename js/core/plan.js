// The day: yesterday's recall first, then trip and lesson parts (70/30 before the trip ends),
// at most 5 new words and 2 new patterns, about 20 minutes. Reviews fill in after.
import { TRIP_END } from './dates.js';
export const NEW_WORDS = 5, NEW_PATTERNS = 2, TARGET = 20, MAX = 60;
export function planDay(st, today) {
  const out = []; let words = 0, pats = 0, min = 0;
  const add = x => { out.push(x); min += x.min; };
  if (st.yesterday?.length) add({ kind: 'recall', min: 2, items: st.yesterday });
  const before = today <= TRIP_END, trips = [...(st.tripNext || [])], lessons = [...(st.lessonNext || [])];
  const fits = x => words + (x.newWords || 0) <= NEW_WORDS && pats + (x.patterns || 0) <= NEW_PATTERNS;
  const take = list => { if (!list.length || !fits(list[0])) return false; const x = list.shift(); // parts stay in order
    words += x.newWords || 0; pats += x.patterns || 0; add({ min: 6, ...x, kind: list === trips ? 'trip' : 'lesson' }); return true; };
  let n = 0;
  while (min < TARGET - 2 && (trips.length || lessons.length)) {
    const wantTrip = before ? (n % 10) < 7 : (n % 10) >= 7; n++;
    if (!(wantTrip ? take(trips) || take(lessons) : take(lessons) || take(trips))) break;
  }
  if (st.due) add({ kind: 'review', min: Math.max(1, Math.round(st.due * 0.4)) });
  return out;
}
