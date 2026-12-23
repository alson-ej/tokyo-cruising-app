import test from 'node:test';
import assert from 'node:assert/strict';
import { day, addDays } from './dates.js';
import { score, verdict, diff } from './check.js';
import { review, isKnown, dueCards, newCard } from './srs.js';
import { makeQueue } from './queue.js';
import { planDay } from './plan.js';
import { encode, decode } from './backup.js';

test('dates', () => {
  assert.equal(day(new Date(2027, 1, 3)), '2027-02-03');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('score: exact kana, kanji form, and hallucinations', () => {
  const l = { ja: 'すみません、えきはどこですか', kj: 'すみません、駅はどこですか' };
  assert.equal(score('すみません駅はどこですか。', l), 1);
  assert.ok(score('すみません、えきはどこ', l) >= 0.5);
  assert.ok(score('ご視聴ありがとうございました', l) < 0.5);
  assert.ok(score('', l) < 0.5);
  assert.equal(verdict(0.8), 'good'); assert.equal(verdict(0.6), 'near'); assert.equal(verdict(0.2), 'miss');
});

test('diff marks the differing characters of the target', () => {
  const d = diff('えきはどこ', 'えきはどこですか');
  assert.equal(d.map(x => x.c).join(''), 'えきはどこですか');
  assert.deepEqual(d.filter(x => !x.ok).map(x => x.c).join(''), 'ですか');
});

test('srs: intervals, cap, known after 3 separate days', () => {
  let c = newCard({ ja: 'えき', en: 'station' }, 'word', '2027-01-01');
  assert.equal(c.due, '2027-01-02');
  c = review(c, true, '2027-01-02'); assert.equal(c.due, '2027-01-05');
  c = review(c, true, '2027-01-02'); assert.equal(c.days.length, 1); // same day counts once
  c = review(c, true, '2027-01-05'); assert.equal(isKnown(c), false);
  c = review(c, true, '2027-01-12'); assert.equal(isKnown(c), true);
  c = review(c, false, '2027-01-30'); assert.equal(c.box, 0); assert.equal(c.due, '2027-01-31');
  const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i, { id: i, due: '2027-01-01' }]));
  assert.equal(dueCards(many, '2027-01-02').length, 25);
});

test('queue: teach, recall after 2 others, recall again later; dunno forces a copy', () => {
  const q = makeQueue(['a', 'b', 'c'].map(ja => ({ ja, isNew: true })));
  const seen = [];
  let guard = 0;
  while (!q.done && guard++ < 50) {
    const s = q.now; seen.push(`${s.mode}:${s.item.ja}`);
    q.answer(s.item.ja === 'b' && s.mode === 'recall' && !seen.includes('copy:b') ? 'dunno' : 'good');
  }
  assert.ok(q.done);
  assert.equal(seen[0], 'teach:a');
  const ia = seen.indexOf('recall:a'); assert.ok(ia >= 3, seen.join(' '));
  assert.ok(seen.includes('copy:b'));
  assert.ok(seen.lastIndexOf('recall:b') > seen.indexOf('copy:b'));
  assert.deepEqual(q.needHelp.map(x => x.ja), ['b']);
  const r = makeQueue([{ ja: 'x', isNew: true }]); r.answer('good');
  const back = makeQueue.fromJSON(JSON.parse(JSON.stringify(r)));
  assert.equal(back.now.mode, r.now.mode);
});

test('planDay: yesterday recall first, new word cap, trip weight', () => {
  const st = { yesterday: [{ ja: 'えき' }], tripNext: [{ unit: 'T1', node: 0, newWords: 4 }, { unit: 'T2', node: 0, newWords: 4 }], lessonNext: [{ unit: 'MN1', node: 0, newWords: 4, patterns: 1 }], due: 3 };
  const p = planDay(st, '2027-01-10');
  assert.equal(p[0].kind, 'recall');
  const newW = p.reduce((a, x) => a + (x.newWords || 0), 0); assert.ok(newW <= 6, JSON.stringify(p));
  assert.ok(p.some(x => x.kind === 'trip'));
});

test('backup round trip and garbage', async () => {
  const o = { a: 1, s: '駅', cards: { x: { due: '2027-01-01' } } };
  const code = await encode(o);
  assert.ok(code.startsWith('tc3:'));
  assert.deepEqual(await decode(code), o);
  await assert.rejects(decode('garbage'));
});

test('state: plan, finish, yesterday recall next day', async () => {
  const S = await import('./state.js');
  let s = S.fresh();
  const plan = S.todayPlan(s, '2027-01-10');
  assert.equal(plan[0].kind, 'scene'); // a scene opens the day on the Tokyo path
  const ref = plan.find(x => x.kind === 'trip'), part = S.makePart(ref);
  assert.equal(part.learn.length, 6);
  s = S.finish(s, ref, part, part.learn.map(item => ({ item, firstTry: true })), 120, '2027-01-10');
  assert.equal(s.prog.trip.T1, 2);
  assert.equal(Object.keys(s.cards).length, 6);
  const p2 = S.todayPlan(s, '2027-01-11');
  assert.equal(p2[0].kind, 'recall');
  assert.equal(S.recallItems(s, 'recall', '2027-01-11').length, 6);
});

test('course: every lesson and trip part builds; items have clips', async () => {
  const C = await import('./course.js');
  const { ME, STAFF } = await import('../data/clips.js');
  const { key } = await import('./kana.js');
  let n = 0, missing = [];
  for (const u of C.TRIP_UNITS) for (let i = 0; i < C.tripChunks(u); i++) { const p = C.tripPart(u, i); n++; p.learn.forEach(x => ME.has(key(x.ja)) || missing.push(x.ja)); p.listen.forEach(x => STAFF.has(key(x.ja)) || missing.push(x.ja)); }
  for (const u of C.LESSON_UNITS) for (let i = 0; i < C.lessonChunks(u); i++) { const p = C.lessonPart(u, i); n++; [...p.learn, ...p.build].forEach(x => ME.has(key(x.ja)) || missing.push(x.ja)); }
  assert.ok(n > 60);
  assert.deepEqual(missing, []);
});
