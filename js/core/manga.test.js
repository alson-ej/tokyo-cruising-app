import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { comicsFor, comicIds } from './manga.js';
import { COMICS } from '../data/comics.js';
import { lessonPart, tripPart, TRIP_UNITS, LESSON_UNITS, tripChunks, lessonChunks } from './course.js';
import { comicClip, bgSrc, figSrc, comicHtml } from '../ui/comic.js';
import { mePose } from '../ui/cast.js';
const web = new URL('../../', import.meta.url), has = p => existsSync(new URL(p, web));
const all = Object.entries(COMICS);

test('every chapter has a comic, and playing its parts shows each comic exactly once', () => {
  for (const [units, chunks, make] of [[TRIP_UNITS, tripChunks, tripPart], [LESSON_UNITS, lessonChunks, lessonPart]]) for (const u of units) {
    assert.ok(comicIds(u).length, u);
    // Parts are three or six words, in any mix: the day's word cap decides.
    const walk = n => n >= chunks(u) ? [[]] : [1, 2].filter(k => n + k <= chunks(u)).flatMap(k => walk(n + k).map(r => [[n, k], ...r]));
    for (const split of walk(0)) assert.deepEqual(split.flatMap(([n, k]) => comicsFor(make(u, n, k)).map(c => c.id)), comicIds(u), `${u} ${JSON.stringify(split)}`);
  }
});
test('comics are real conversations: 7+ panels, 13+ lines, both sides speak', () => {
  for (const [id, c] of all) {
    const lines = c.p.flatMap(p => p[3]); assert.ok(c.p.length >= 7 && lines.length >= 13, id);
    assert.ok(lines.filter(l => l[0] === 'y').length >= 5 && lines.filter(l => l[0] !== 'y').length >= 5, id);
    for (const [w, ja, zh] of lines) { assert.ok('ydkscha'.includes(w) && ja && zh, `${id} ${ja}`); assert.equal(/[一-龯々]/.test(ja.replace(/\{[^}]+\}/g, '')), false, `${id}: no reading for ${ja}`); }
  }
});
test('whoever speaks is in the picture, and in the right clothes', () => {
  const role = { d: 'daru', k: 'konbini', s: 'station', c: 'cafe', h: 'hotel' };
  for (const [id, c] of all) for (const [, her, me, lines] of c.p) if (her || me) for (const [w] of lines) if (role[w]) assert.ok(her.startsWith(role[w]), `${id}: ${w} speaks but ${her} is drawn`);
});
test('every comic line, place and person exists on disk', () => {
  const need = new Set(all.flatMap(([, c]) => c.p.flatMap(([bg, her, me, lines]) => [bgSrc(bg), her && figSrc(her), me && figSrc('me-' + me), ...lines.map(l => comicClip(l[0], l[1]))]))); need.delete('');
  assert.deepEqual([...need].filter(p => !has(p)), []);
});
test('comics render safely', () => { for (const [, c] of all) { const h = comicHtml(c); assert.ok(!/undefined|\{|\}/.test(h)); } });
test('his pose fits the line, and every pose is drawn', () => {
  for (const [ja, pose] of [['カードで おねがいします', 'card'], ['ありがとうございます', 'nod'], ['ふくろは いりません', 'decline'], ['ふたりです', 'two'], ['これを ください', 'this'], ['しゃしんを とっても いいですか', 'phone'], ['えきは どこですか', 'speak']]) assert.equal(mePose(ja), pose, ja);
  for (const p of ['card', 'nod', 'decline', 'two', 'this', 'phone', 'speak', 'stand', 'listen', 'glad', 'think', 'scratch']) assert.ok(has(`assets/cast/me-${p}.webp`), p);
});
test('the offline list has every new file', () => { const sw = readFileSync(new URL('sw.js', web), 'utf8'); for (const f of ['js/data/comics.js', 'js/ui/comic.js', 'js/ui/figure.js']) assert.ok(sw.includes(f)); });
