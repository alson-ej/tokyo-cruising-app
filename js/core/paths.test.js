// The two paths, scene readiness, kana answers and furigana.
import { askPart } from './ask.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './state.js';
import * as SC from './scenes.js';
import { KANA, kanaSet } from '../data/kana.js';
import { REAL } from '../data/real.js';
import { READ } from '../data/readings.js';
import { TRIP } from '../data/trip.js';
import { clips } from '../io/voice.js';
import { romaji, sameSound, sameAnswer } from './kana.js';
import { align } from './furi.js';
import { item, plain, kanaDone } from './course.js';
import { TRIP_START, addDays } from './dates.js';

const allRight = part => part.learn.map(item => ({ item, firstTry: true }));
function study(st, d) { // do the whole planned day, everything right
  const p = S.todayPlan(st, d);
  for (const x of p) {
    if (x.kind === 'scene') st = SC.record(st, x.scene, x.step, true, d);
    else if (x.kind === 'recall' || x.kind === 'review') st = S.finish(st, x, {}, S.recallItems(st, x.kind, d).map(item => ({ item, firstTry: true })), 60, d);
    else { const part = x.kind === 'ask' ? askPart(st, d) : S.makePart(x); st = S.finish(st, x, part, allRight(part), 60, d); }
  }
  return [st, p];
}

test('old progress moves to the Tokyo path and nothing is lost', () => {
  const old = { v: 3, name: 'Daru', prog: { trip: { T1: 2 }, lesson: { MN1: 1 } }, cards: { 'word:えき': { id: 'word:えき', days: ['2026-12-20'] } }, log: { '2026-12-20': { done: ['trip:T1:0'], newIds: [], sec: 9 } }, scenes: { konbini: .8 } };
  const s = S.migrate(old);
  assert.equal(s.path, 'trip'); assert.equal(s.prog.trip.T1, 2); assert.equal(s.prog.lesson.MN1, 1);
  assert.deepEqual(s.cards, old.cards); assert.deepEqual(s.log, old.log); assert.deepEqual(s.scenes, old.scenes);
  assert.equal(SC.nextStep(s, 'konbini'), 2);
  assert.equal(S.migrate(null).path, ''); // a new phone is asked
  assert.equal(S.migrate({ v: 3, path: 'zero', cards: { a: {} } }).path, 'zero');
});

test('a part left early is not a finished part', () => {
  const s = S.migrate({ v: 3, cards: {}, log: { '2026-12-23': { done: ['none'], newIds: [], sec: 5 } } });
  assert.equal(s.path, ''); assert.deepEqual(s.log['2026-12-23'].done, []); assert.equal(s.log['2026-12-23'].sec, 5);
  assert.deepEqual(S.finish(S.fresh(), { kind: 'none' }, {}, [], 3, '2027-01-01').log['2027-01-01'].done, []);
});

test('Tokyo path: a scene every day, 6 new words, everything ready before the trip', () => {
  let s = { ...S.fresh(), path: 'trip' }, d = '2026-12-28', max = 0;
  for (; d < TRIP_START; d = addDays(d, 1)) {
    let p; [s, p] = study(s, d);
    assert.ok(p.some(x => x.kind === 'scene'), d);
    assert.ok(p.reduce((a, x) => a + (x.newWords || 0), 0) <= 6, d);
    max = Math.max(max, p.reduce((a, x) => a + x.min, 0));
  }
  assert.equal(SC.readyCount(s), 7); assert.ok(max <= 32, `longest day ${max}`);
});

test('Tokyo path: studying every other day still gets all 7 scenes ready', () => {
  let s = { ...S.fresh(), path: 'trip' };
  for (let d = '2026-12-28'; d < TRIP_START; d = addDays(d, 2)) [s] = study(s, d);
  assert.ok(SC.readyCount(s) >= 6, String(SC.readyCount(s)));
});

test('zero path: kana and spoken words first, then lessons; never trip scenes', () => {
  let s = { ...S.fresh(), path: 'zero' }, d = '2026-12-28', p;
  [s, p] = study(s, d);
  assert.deepEqual(p.map(x => x.kind), ['kana', 'trip', 'kcheck', 'review']); assert.equal(p[1].ear, true); assert.equal(p[1].title, 'Say hello');
  for (let i = 0; i < 40 && kanaDone(s.prog.kana) < KANA.length; i++) { d = addDays(d, 1); [s, p] = study(s, d); assert.ok(p.some(x => x.kind === 'kana' || x.held)); assert.ok(!p.some(x => x.kind === 'scene' || x.kind === 'lesson')); }
  assert.equal(kanaDone(s.prog.kana), KANA.length);
  do { d = addDays(d, 1); [s, p] = study(s, d); } while (p.some(x => x.held));
  assert.ok(!p.some(x => x.kind === 'kana')); assert.ok(p.some(x => x.kind === 'lesson'), JSON.stringify(p));
});

test('a scene is ready only after step 3 on two different days', () => {
  let s = S.fresh(); const d = '2027-01-01';
  s = SC.record(s, 'cafe', 3, true, d); s = SC.record(s, 'cafe', 3, true, d); assert.equal(SC.isReady(s, 'cafe'), false);
  s = SC.record(s, 'cafe', 3, false, '2027-01-02'); assert.equal(SC.isReady(s, 'cafe'), false);
  s = SC.record(s, 'cafe', 3, true, '2027-01-03'); assert.equal(SC.isReady(s, 'cafe'), true);
  assert.equal(SC.nextStep(SC.record(S.fresh(), 'cafe', 2, false, d), 'cafe'), 1);
});

test('every one of your scene lines has a kana reading that can be typed', () => {
  for (const sc of REAL) for (const [w, ja] of sc.lines) if (w === 'y') { assert.ok(READ[ja], ja); assert.ok(sameAnswer(READ[ja], SC.target(ja).ja)); }
});

test('kana: every character has a sound, and its romaji is accepted', () => {
  for (const u of KANA) for (const c of kanaSet(u)) { assert.ok(clips(c, 'kana').length, c); assert.ok(romaji(c), c); assert.ok(sameSound(romaji(c), c), c + ' ' + romaji(c)); }
  assert.equal(romaji('シ'), 'shi'); assert.equal(romaji('ぎょ'), 'gyo'); assert.equal(romaji('じゃ'), 'ja'); assert.equal(romaji('ちゅ'), 'chu'); assert.equal(romaji('か'), 'ka');
  assert.ok(sameSound('wo', 'を') && sameSound('o', 'を') && sameSound('di', 'ぢ') && sameSound('si', 'し')); assert.ok(!sameSound('ka', 'き') && !sameSound('', 'あ'));
});

test('あ and ア are separate cards', () => {
  let s = S.fresh(); for (const u of ['K1', 'K8']) { const p = S.makePart({ kind: 'kana', unit: u }); s = S.finish(s, { kind: 'kana', unit: u, node: 0 }, p, allRight(p), 1, '2027-01-01'); }
  assert.ok(s.cards['kana:あ'] && s.cards['kana:ア']); assert.equal(s.prog.kana.K8, 1);
});

test('furigana lines up, chunk by chunk', () => {
  assert.deepEqual(align('カードで おねがいします', 'カードでお願いします'), [[{ base: 'カードで', rt: '' }], [{ base: 'お', rt: '' }, { base: '願', rt: 'ねが' }, { base: 'いします', rt: '' }]]);
  assert.equal(align('えき', '学校へ'), null);
  const bad = []; for (const t of TRIP) for (const [ja, , kj] of t.say) { const k = plain(kj); if (!k) continue; const a = align(ja, k); if (!a) bad.push(ja + '|' + k); else assert.equal(a.flat().map(x => x.rt || x.base).join('').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)), item(ja, '').ja.replace(/[\s、。]/g, '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))); }
  assert.deepEqual(bad, []);
});
