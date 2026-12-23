// Surprise questions: every one can be heard, understood and answered, and the picker keeps its rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { QUESTIONS, kana, kanji, pickAsks, saveAsks, unlocked, askPart, ASK_N } from './ask.js';
import { best } from './check.js';
import { askClip, sayClips } from '../io/voice.js';
import { REAL } from '../data/real.js';
import { tripChunks, TRIP_UNITS } from './course.js';
import { fresh, finish, todayPlan, migrate } from './state.js';
const web = new URL('../../', import.meta.url), on = u => existsSync(new URL(u, web)), all = Object.fromEntries(TRIP_UNITS.map(u => [u, tripChunks(u)]));
test('every question has a sound, a Chinese meaning and answers that count', () => {
  assert.equal(new Set(QUESTIONS.map(q => q.id)).size, QUESTIONS.length);
  for (const q of QUESTIONS) {
    assert.ok(on(askClip(q).url), q.ask); for (const c of sayClips(q.answers[0])) assert.ok(on(c.url), q.ask + ' answer');
    assert.ok(q.zh && all[q.unit], q.ask); assert.doesNotMatch(kana(q.q) + q.answers.map(a => a.ja).join(''), /[一-龯{}|]/, q.ask); // readings are complete
    for (const a of [q.reply, ...q.reply.also]) { assert.equal(best(a.kj, q.reply).v, 'good', a.kj); assert.equal(best(a.ja, q.reply).v, 'good', a.ja); }
    assert.equal(best('トイレはどこですか', q.reply).v === 'good', false, q.ask);
  }
});
test('scene questions show exactly what the recording says', () => { for (const q of QUESTIONS.filter(x => x.real)) { const [, id, n] = /^(.+)-(\d+)$/.exec(q.real); const want = REAL.find(s => s.id === id).lines[n - 1][1]; assert.ok(kanji(q.q) === want, `${q.ask}: ${kanji(q.q)} / ${want}`); } });
test('either answer to a yes or no question is right', () => { const q = QUESTIONS.find(x => x.ask === 'heat'); for (const h of ['はい', 'お願いします', 'いいえ、大丈夫です。', '大丈夫です', 'いいえ']) assert.equal(best(h, q.reply).v, 'good', h); });
test('only topics you finished are asked; missed ones come back first, but not the same day', () => {
  assert.equal(unlocked({}).length, 0); const st = { prog: { trip: { T2: all.T2 } } }; assert.ok(unlocked(st.prog.trip).length >= ASK_N); assert.ok(pickAsks(st, '2027-01-11').every(q => q.unit === 'T2'));
  const full = { prog: { trip: all }, asks: { heat: { n: 1, ok: false, last: '2027-01-10' }, bag: { n: 1, ok: false, last: '2027-01-11' }, chop: { n: 1, ok: true, last: '2027-01-10' } } };
  for (let i = 0; i < 30; i++) { const p = pickAsks(full, '2027-01-11').map(q => q.ask); assert.equal(new Set(p).size, 5); assert.ok(p.includes('heat')); assert.ok(!p.includes('bag') && !p.includes('chop')); }
  let s = full; const seen = new Set(); for (let d = 11; d < 25; d++) { const t = `2027-01-${d}`, p = pickAsks(s, t); p.forEach(q => seen.add(q.ask)); s = { ...s, asks: saveAsks(s.asks, p.map(q => ({ item: q, firstTry: true })), t) }; } assert.equal(seen.size, QUESTIONS.length - 2 + (seen.has('bag') ? 1 : 0) + (seen.has('chop') ? 1 : 0)); // all of them within two weeks
});
test('in the plan on the Tokyo path until the trip ends, saved without making word cards', () => {
  const st = { ...fresh(), path: 'trip' }, has = (s, d) => todayPlan(s, d).some(x => x.kind === 'ask'); st.prog.trip = { T1: all.T1, T2: all.T2 };
  assert.ok(has(st, '2027-01-11')); assert.ok(!has(st, '2027-03-01')); assert.ok(!has({ ...st, path: 'zero' }, '2027-01-11')); assert.ok(!has({ ...fresh(), path: 'trip' }, '2027-01-11'));
  const part = askPart(st, '2027-01-11'), out = finish(st, { kind: 'ask' }, part, [{ item: { id: part.ask[0].id, ask: part.ask[0].ask }, firstTry: false }], 60, '2027-01-11');
  assert.deepEqual(out.asks[part.ask[0].ask], { n: 1, ok: false, last: '2027-01-11' }); assert.equal(Object.keys(out.cards).length, 0); assert.ok(out.log['2027-01-11'].done.includes('ask'));
  assert.deepEqual(migrate({ v: 3, path: 'trip' }).asks, {});
});
