// The model edit, on a tiny made-up model file, and spellings that must not cost points.
import test from 'node:test';
import assert from 'node:assert/strict';
import { shorten, MARK } from '../io/short.js';
import { score, kanjiNumber } from './check.js';
const e = new TextEncoder(), f = (n, b) => { b = typeof b === 'string' ? e.encode(b) : Uint8Array.from(b); assert.ok(b.length < 128); return [n * 8 + 2, b.length, ...b]; };
const model = Uint8Array.from([8, 8, ...f(7, [...f(1, [...f(1, 'sound'), ...f(1, 'table'), ...f(2, 'sum'), ...f(4, 'Add')]), ...f(5, [8, 0xdc, 11, 8, 128, 4, 16, 1, ...f(8, 'table')])]), 80, 1]);
test('only the position table is cut to the length of the sound', () => {
  const out = new TextDecoder('latin1').decode(shorten(model)); for (const w of ['Shape', 'Gather', 'Slice', 'Add', MARK]) assert.ok(out.includes(w), w);
  assert.ok(out.indexOf('Slice') < out.indexOf('Add')); assert.deepEqual(shorten(shorten(model)), shorten(model)); // doing it twice changes nothing
  assert.throws(() => shorten(Uint8Array.from([8, 8, ...f(7, f(2, 'g'))])));
});
test('a right answer never loses points for how the check spells it', () => {
  for (const [h, ja, kj] of [['100円', 'ひゃくえん', '百円'], ['1,000円', 'せんえん', '千円'], ['2人です。', 'ふたりです', '二人です'], ['これを一つ下さい', 'これを ひとつ ください', 'これを一つください'], ['美味しいです', 'おいしいです', '']]) assert.equal(score(h, { ja, kj }), 1, h);
  assert.ok(score('200円', { ja: 'ひゃくえん', kj: '百円' }) < 1); assert.deepEqual(['0', '10', '105', '860', '15000'].map(kanjiNumber), ['〇', '十', '百五', '八百六十', '一万五千']);
});
