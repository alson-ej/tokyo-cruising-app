import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fourPanels } from './manga.js';
import { lessonPart, tripPart } from './course.js';
import { clips } from '../io/voice.js';

test('lesson manga is four panels: place, you, her, daru', () => {
  const p = fourPanels({ manga: [{ who: 'her', ja: 'はじめまして。' }, { who: 'you', ja: 'はじめまして。' }, { who: 'her', ja: 'よろしく。' }] }, { place: 'Cafe' });
  assert.equal(p.length, 4);
  assert.deepEqual(p.map(x => x.who), ['her', 'you', 'her', 'daru']);
  assert.deepEqual(p[1].lines, ['はじめまして。']);
  assert.equal(p[0].cap, 'Cafe');
});
test('trip part without dialogue still has you speaking', () => {
  const p = fourPanels({ learn: [{ ja: 'すみません' }], listen: [] });
  assert.equal(p.length, 4); assert.deepEqual(p[1].lines, ['すみません']); assert.deepEqual(p[2].lines, []);
});
test('daru line depends on score', () => {
  assert.deepEqual(fourPanels({ learn: [] }, { score: 1 })[3].lines, ['すごいね']);
  assert.deepEqual(fourPanels({ learn: [] }, { score: .3 })[3].lines, ['がんばって']);
});
test('every real part gives 4 panels and you always speak a recorded line', () => {
  for (const id of ['MN1', 'MN2', 'MN3']) for (let n = 0; n < 6; n++) { const part = lessonPart(id, n); if (!part) break;
    const p = fourPanels(part); assert.equal(p.length, 4); assert.ok(p[1].lines.length, `${id}/${n}`);
    for (const l of p[1].lines) assert.ok(clips(l, 'you').length, `no clip ${l}`); }
  for (const l of Object.values({ a: 'すごいね', b: 'いいね', c: 'がんばって' })) assert.ok(clips(l, 'daru').length);
  const t = tripPart('T1', 0); assert.equal(fourPanels(t)[1].lines.length > 0, true);
});
