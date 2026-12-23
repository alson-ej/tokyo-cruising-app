// Mixed order, six-word parts, old words woven in, and the end-of-day round.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeQueue } from './queue.js';
import * as S from './state.js';
import { tripPart, lessonPart, TRIP_UNITS, tripChunks, nextParts } from './course.js';
import { addDays } from './dates.js';
const run = (n, old, miss = 0) => { const q = makeQueue([...Array.from({ length: n }, (_, i) => ({ ja: 'n' + i, isNew: true })), ...Array.from({ length: old }, (_, i) => ({ ja: 'o' + i }))], null, { mix: true }), out = [];
  while (!q.done && out.length < 99) { const s = q.now; out.push([s.mode, s.item.ja]); q.answer(s.mode === 'recall' && miss-- > 0 ? 'miss' : 'good'); } return out; };

test('mixed queue: each new word twice, each old word once, never the same round again', () => {
  for (let k = 0; k < 200; k++) for (const [n, old] of [[3, 0], [3, 2], [6, 0], [6, 3], [2, 0], [1, 0], [0, 5]]) {
    const o = run(n, old); assert.equal(o.length, n * 2 + old, JSON.stringify(o));
    for (let i = 0; i < n; i++) { const t = o.findIndex(x => x[0] === 'teach' && x[1] === 'n' + i), r = o.findIndex(x => x[0] === 'recall' && x[1] === 'n' + i); assert.ok(r > t + (n > 1 ? 1 : 0), JSON.stringify(o)); }
    if (n >= 3) { const say = m => o.filter(x => x[0] === m && x[1][0] === 'n').map(x => x[1]).join(); assert.ok(say('teach') !== say('recall'), JSON.stringify(o)); }
    for (let i = 3; i < o.length; i++) assert.ok(!(n > 3 && o.slice(i - 3, i + 1).every(x => x[0] === 'teach')));
  }
  assert.equal(run(3, 0, 1).length, 8); // a miss adds a copy and a second try
});
test('six words come as one part and move progress by two steps', () => {
  let s = { ...S.fresh(), path: 'trip' }; const d = '2026-12-28', p = S.todayPlan(s, d), t = p.filter(x => x.kind === 'trip');
  assert.equal(t.length, 1); assert.equal(t[0].newWords, 6); assert.equal(p.at(-1).kind, 'review');
  const part = S.makePart(t[0]); assert.equal(part.learn.length, 6);
  s = S.finish(s, t[0], part, part.learn.map(item => ({ item, firstTry: true })), 9, d); assert.equal(s.prog.trip.T1, 2);
  // the end-of-day round holds today's six; a right answer keeps them due tomorrow
  const again = S.recallItems(s, 'review', d); assert.equal(again.length, 6);
  s = S.finish(s, { kind: 'review' }, {}, again.map(item => ({ item, firstTry: true })), 9, d);
  assert.ok(Object.values(s.cards).every(c => c.due === addDays(d, 1) && c.days.length === 1));
  assert.equal(S.yesterdayItems(s, addDays(d, 1)).length, 6);
});
test('a plan saved before this change still works', () => {
  const s = S.finish(S.fresh(), { kind: 'trip', unit: 'T1', node: 0 }, {}, [], 1, '2026-12-28'); assert.equal(s.prog.trip.T1, 1);
  assert.equal(S.makePart({ kind: 'trip', unit: 'T1', node: 1 }).learn.length, 3);
});
test('pairs cover every phrase once, in order', () => {
  for (const u of TRIP_UNITS) { const single = [], pair = []; for (let n = 0; n < tripChunks(u); n++) single.push(...tripPart(u, n).learn.map(x => x.id));
    for (let n = 0; n < tripChunks(u); n += 2) { const p = tripPart(u, n, 2); pair.push(...p.learn.map(x => x.id)); assert.equal(!!p.scene, n + 2 >= tripChunks(u)); } assert.deepEqual(pair, single); }
  assert.equal(lessonPart('MN1', 0, 2).learn.length, 6); assert.ok(nextParts('trip', { T4: 2 }, 99, 2).find(p => p.unit === 'T4').span === 1);
});
test('old words come from what is due, never yesterday’s or kana', () => {
  const d = '2027-01-10', c = (id, type, due, o = {}) => ({ id, type, ja: id, due, days: [], ...o });
  const s = { ...S.fresh(), cards: Object.fromEntries([c('a', 'phrase', d), c('b', 'word', d), c('k', 'kana', d), c('y', 'word', d), c('later', 'word', '2027-02-01'), c('e', 'word', '2027-01-01'), c('f', 'word', d)].map(x => [x.id, x])), log: { '2027-01-09': { newIds: ['y'], done: [], sec: 0 } } };
  const m = S.mixItems(s, { learn: Array(6) }, d).map(x => x.id); assert.equal(m.length, 3); assert.equal(m[0], 'e'); assert.ok(!m.includes('k') && !m.includes('y') && !m.includes('later'));
  assert.equal(S.mixItems(s, { learn: Array(3) }, d).length, 2);
});
test('nobody gets stuck: missing everything still ends', () => {
  const q = makeQueue([{ ja: 'a', isNew: true }, { ja: 'b', isNew: true }], null, { mix: true }); let n = 0;
  while (!q.done && n < 99) { n++; q.answer('miss'); } assert.ok(n <= 16, String(n)); assert.equal(q.needHelp.length, 2);
});
test('short words and counting words are judged fairly', async () => {
  const { score, verdict } = await import('./check.js'), v = (h, ja, kj) => verdict(score(h, { ja, kj }), ja);
  assert.equal(v('2つ', 'ふたつ', '二つ'), 'good'); assert.equal(v('1つ', 'ひとつ', '一つ'), 'good'); assert.equal(v('イエ', 'いいえ'), 'good'); assert.equal(v('ヘッキー', 'えき', '駅'), 'near');
  assert.equal(v('はい', 'いいえ'), 'near'); assert.equal(v('ありがとう', 'えき'), 'miss'); assert.equal(v('すみせん', 'すみません駅はどこ'), 'miss');
});
