// Where everything happens. The comics' places, tinted: new (pencil), on (green), lit (lamps on), night (before the lights).
export const place = (name, look = 'on') => `assets/place/${name}-${look}.webp`;
export const SCENE = { konbini: 'till', station: 'platform', directions: 'alley', cafe: 'cafe', restaurant: 'table', hotel: 'lobby', smalltalk: 'park' };
export const UNIT = {
  T1: 'gate', T2: 'till', T3: 'cafe', T4: 'aisle', T5: 'platform', T6: 'alley', T7: 'lobby', T8: 'park',
  MN1: 'park', MN2: 'room', MN3: 'shop', MN4: 'room', MN5: 'gate', MN6: 'cafe', MN7: 'table', MN8: 'temple', MN9: 'park', MN10: 'room', MN11: 'aisle', MN12: 'tickets', MN13: 'alley', MN14: 'lobby',
};
const ASK = { konbini: 'till', cafe: 'table', station: 'platform', hotel: 'lobby', daru: 'alley' };
export const askPlace = q => /shop|clothes|fitting/i.test(q.place) ? 'shop' : ASK[q.role] || 'alley';
// The place for a plan item or a part.
export const placeOf = ref => ref?.kind === 'scene' ? SCENE[ref.scene] : ref?.kind === 'ask' ? 'till' : ref?.kind === 'kcheck' ? 'table' : UNIT[ref?.unit] || 'room';
export const bg = (name, look = 'on', cls = 'bg') => `<img class="${cls}" alt="" src="${place(name, look)}">`;
// The lights come on: the same place at night, then lit. The konbini is seen from the street.
export const lights = id => id === 'konbini' ? [place('store', 'night'), place('store', 'glow')] : [place(SCENE[id], 'night'), place(SCENE[id], 'lit')];
// Little windows: one per place or lesson, lit when done.
export const wins = (n, of) => `<span class="wins" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
