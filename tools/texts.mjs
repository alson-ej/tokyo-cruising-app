// Every line the learner says, and every staff line from the old trip topics, for recording.
import { PACKS } from '../js/data/lessons.js';
import { TRIP } from '../js/data/trip.js';
import { SCENES } from '../js/data/scenes.js';
import { key } from '../js/core/kana.js';
import fs from 'node:fs';
const me = new Map(), add = t => { t = String(t || '').trim(); if (t && !me.has(key(t))) me.set(key(t), t); };
for (const p of Object.values(PACKS)) { p.words.forEach(w => add(w.jp)); p.sentences.forEach(s => add(s.kana || s.jp)); p.tip.examples.forEach(e => add(e.jp)); }
for (const t of TRIP) { t.say.forEach(x => add(x[0])); t.hear.forEach(x => add(x[2])); }
for (const parts of Object.values(SCENES)) for (const p of parts) for (const l of p) if (l.who === 'you') add(l.ja);
const ROLE = { T1: 'konbini', T2: 'konbini', T3: 'cafe', T4: 'konbini', T5: 'station', T6: 'station', T7: 'hotel', T8: 'daru' };
const staff = TRIP.flatMap(t => t.hear.map(x => ({ role: ROLE[t.id], text: x[0], key: key(x[0]) })));
fs.writeFileSync('tools/texts.json', JSON.stringify({ me: [...me].map(([k, t]) => ({ key: k, text: t })), staff }, null, 1));
console.log('me', me.size, 'staff', staff.length);
