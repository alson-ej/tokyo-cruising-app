// Review cards. Grading comes only from the speech or typing check.
import { addDays } from './dates.js';
export const STEPS = [1, 3, 7, 14, 30, 60], CAP = 15;
export const newCard = (item, type, today) => ({ id: type + ':' + item.ja, ja: item.ja, kj: item.kj || '', en: item.en || '', zh: item.zh || '', type, box: 0, due: addDays(today, 1), days: [] });
export function review(card, ok, today) {
  if (!ok) return { ...card, box: 0, due: addDays(today, 1) };
  const days = card.days.includes(today) ? card.days : [...card.days, today];
  const box = card.days.includes(today) ? card.box : Math.min(card.box + 1, STEPS.length - 1);
  return { ...card, box, days, due: addDays(today, STEPS[box]) };
}
export const isKnown = c => (c?.days?.length || 0) >= 3;
export const dueCards = (cards, today, cap = CAP) => Object.values(cards).filter(c => c.due && c.due <= today).sort((a, b) => a.due.localeCompare(b.due)).slice(0, cap);
