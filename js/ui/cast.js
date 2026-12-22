// Who acts in each part, and which action they do. Every trip unit is a little story with its own cast.
const pick = (a, i) => a[((i % a.length) + a.length) % a.length];
export const STORY = {
  T1: { role: 'station', place: 'Arrival at the station', acts: ['salute', 'guide', 'happy', 'talk'], me: ['bow', 'happy', 'talk', 'shock'] },
  T2: { role: 'konbini', place: 'At the register', acts: ['scan', 'screen', 'bag', 'talk'], me: ['talk', 'happy', 'calm', 'bow'] },
  T3: { role: 'cafe', place: 'Lunch spot', acts: ['write', 'serve', 'latte', 'happy'], me: ['talk', 'happy', 'calm', 'bow'] },
  T4: { role: 'konbini', place: 'Konbini run', acts: ['bag', 'scan', 'bow', 'screen'], me: ['talk', 'calm', 'happy', 'shock'] },
  T5: { role: 'station', place: 'Ticket gates', acts: ['ticket', 'whistle', 'guide', 'talk'], me: ['map', 'talk', 'shock', 'walk'] },
  T6: { role: 'station', place: 'Lost in the streets', acts: ['guide', 'talk', 'happy', 'salute'], me: ['map', 'walk', 'tired', 'talk'] },
  T7: { role: 'hotel', place: 'Hotel front desk', acts: ['pc', 'key', 'bow', 'lift'], me: ['tired', 'talk', 'happy', 'bow'] },
  T8: { role: 'cafe', place: 'Making friends', acts: ['happy', 'talk', 'latte', 'yawn'], me: ['walk', 'talk', 'happy', 'bow'] },
};
const DARU_POSES = ['idle', 'happy', 'tease', 'listen', 'go', 'cheer'];
// Flat art for the lesson screens; ink art only on manga pages.
export const flat = (role, act) => `assets/cast/${role}-${act}.webp`;
export const ink = (role, act) => `assets/ink/${role}-${act}.webp`;
export const daruFlat = (o, p) => `assets/daru/${o}/${p}.webp`;
export const daruInk = (o, p) => `assets/ink/daru-${o}-${p}.webp`;
// The partner for item i of a part: trip units have their staff; lessons are with Daru.
export function partner(ref, i = 0) {
  const s = STORY[ref?.unit];
  if (s) return { role: s.role, src: flat(s.role, pick(s.acts, i)), ink: ink(s.role, pick(s.acts, i)), place: s.place };
  const p = pick(DARU_POSES, i + (ref?.node || 0));
  return { role: 'daru', src: daruFlat('a', p), ink: daruInk('a', p), place: 'Study date with Daru' };
}
export const meArt = (ref, i = 0, inkStyle = false) => { const a = pick(STORY[ref?.unit]?.me || ['talk', 'happy', 'calm', 'bow'], i); return inkStyle ? ink('me', a) : flat('me', a); };
