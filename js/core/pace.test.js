// Eight weeks of study, simulated: 85% right first time, one day in four missed. Old words must not pile up.
import { askPart } from './ask.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './state.js';
import { record } from './scenes.js';
import { addDays } from './dates.js';
import { encode, decode } from './backup.js';
import { HOLD } from './plan.js';
import { TRIP_UNITS, tripChunks } from './course.js';
const NEW = ['trip', 'lesson', 'kana', 'kcheck'];
function study(path, seed, days = 57) {
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let s = { ...S.fresh(), path }, d = '2026-12-24', over = 0;
  for (let i = 0; i < days; i++, d = addDays(d, 1)) {
    if (rnd() < .25) continue;
    over = Object.values(s.cards).filter(c => c.due <= d).length;
    const plan = S.todayPlan(s, d); s = S.withPlan(s, plan, d); assert.ok(plan.length, d);
    assert.equal(plan.some(x => NEW.includes(x.kind)) && over > HOLD, false, `${d}: new words with ${over} due`);
    for (const x of plan) {
      if (x.kind === 'scene') { s = record(s, x.scene, x.step, rnd() < .85, d); continue; }
      const old = x.kind === 'recall' || x.kind === 'review', part = old ? { learn: S.recallItems(s, x.kind, d) } : x.kind === 'ask' ? askPart(s, d) : S.makePart(x);
      const items = [...part.learn, ...(['trip', 'lesson'].includes(x.kind) ? S.mixItems(s, part, d) : [])];
      s = S.finish(s, x, part, items.map(item => ({ item, firstTry: rnd() < .85 })), 60, d);
    }
  }
  return { s, over };
}
for (const path of ['trip', 'zero']) test(`${path}: old words stay under control for eight weeks`, () => {
  const runs = [1, 2, 3, 4, 5].map(i => study(path, i * 7919)), end = runs.map(r => r.over).sort((a, b) => a - b);
  assert.ok(end[2] < 60, `middle result: ${end}`);
  if (path === 'trip') for (const { s } of runs) assert.ok(TRIP_UNITS.every(u => (s.prog.trip[u] || 0) >= tripChunks(u)), 'every trip phrase is taught');
});
test('a backup brings everything back, and the reminder comes once a week', async () => {
  const { s } = study('trip', 5, 12); assert.deepEqual(await decode(await encode(s)), JSON.parse(JSON.stringify(s)));
  assert.equal(S.backupDue(S.fresh(), '2027-01-01'), false); const one = { ...S.fresh(), log: { '2027-01-01': { done: ['x'] } } };
  assert.equal(S.backupDue(one, '2027-01-07'), false); assert.equal(S.backupDue(one, '2027-01-08'), true); assert.equal(S.backupDue({ ...one, backup: '2027-01-08' }, '2027-01-14'), false);
});
