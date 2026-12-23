import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { SCENE, UNIT, place, placeOf, askPlace, lights } from '../ui/places.js';
import { REAL } from '../data/real.js';
import { TRIP_UNITS, LESSON_UNITS } from './course.js';
import { QUESTIONS } from './ask.js';
const has = p => assert.ok(existsSync(new URL('../../' + p, import.meta.url)), p);
test('every scene has its place in all looks, and lights to turn on', () => { for (const s of REAL) { for (const l of ['new', 'on', 'lit']) has(place(SCENE[s.id], l)); lights(s.id).forEach(has); } });
test('every trip topic, lesson, question and daily part happens somewhere', () => {
  for (const u of TRIP_UNITS) for (const l of ['new', 'on', 'lit']) has(place(UNIT[u], l));
  for (const u of LESSON_UNITS) { assert.ok(UNIT[u], u); has(place(UNIT[u])); }
  for (const q of QUESTIONS) has(place(askPlace(q)));
  for (const kind of ['recall', 'review', 'ask', 'kana', 'kcheck']) has(place(placeOf({ kind, unit: 'K1' })));
  has(place('room', 'lit'));
});
