// Content integrity: every line the learner can reach has audio, every trip and scene line has a meaning,
// and the offline cache lists every module the app loads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const WEB = resolve(here, '..', '..');           // the web/ folder
const load = rel => import(pathToFileURL(join(here, rel)).href);

const { TRIP } = await load('../data/trip.js');
const { REAL } = await load('../data/real.js');
const { PACKS } = await load('../data/lessons.js');
const { WORDS, LINES } = await load('../data/zh.js');
const { clips } = await load('../io/voice.js');
const { phraseUrls } = await load('../ui/phrase.js');

const meaningOf = ja => WORDS[ja]?.zh || LINES[ja]?.zh || '';
const onDisk = url => existsSync(join(WEB, url));

test('every trip "you say" and "they say" line has a recorded clip', () => {
  for (const t of TRIP) {
    for (const [ja] of t.say) assert.ok(clips(ja, 'you').length, `${t.id} say: ${ja}`);
    for (const [ja, , reply] of t.hear) {
      assert.ok(clips(ja, TRIP_ROLE_OF(t)).length, `${t.id} hear: ${ja}`);
      if (reply) assert.ok(clips(reply, 'you').length, `${t.id} reply: ${reply}`);
    }
  }
});

test('every trip line has a Chinese meaning (human or draft)', () => {
  for (const t of TRIP) {
    for (const [ja] of t.say) assert.ok(meaningOf(ja), `${t.id} say: ${ja}`);
    for (const [ja, , reply] of t.hear) {
      assert.ok(meaningOf(ja), `${t.id} hear: ${ja}`);
      if (reply) assert.ok(meaningOf(reply), `${t.id} reply: ${reply}`);
    }
  }
});

test('every phrasebook clip file exists on disk', () => {
  const missing = phraseUrls().filter(u => !onDisk(u));
  assert.deepEqual(missing, []);
});

test('every scene line has real-speed audio and a Chinese meaning', () => {
  for (const sc of REAL) {
    sc.lines.forEach(([, ja], i) => {
      const file = `assets/real/${sc.id}-${String(i + 1).padStart(2, '0')}.mp3`;
      assert.ok(onDisk(file), `${sc.id} audio ${i + 1}`);
      assert.ok(meaningOf(ja), `${sc.id} meaning ${i + 1}: ${ja}`);
    });
  }
});

test('every lesson word has a recorded clip', () => {
  for (const [id, p] of Object.entries(PACKS)) {
    for (const w of p.words) assert.ok(clips(w.jp, 'you').length, `${id}: ${w.jp}`);
  }
});

test('lesson words all have a Chinese meaning', () => {
  const missing = Object.values(PACKS).flatMap(p => p.words).filter(w => !meaningOf(w.jp)).map(w => w.jp);
  assert.deepEqual(missing, []);
});

test('the offline cache lists every module the app loads, and every listed file exists', () => {
  // Walk the static import graph from js/main.js.
  const seen = new Set();
  const walk = file => {
    if (seen.has(file)) return; seen.add(file);
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
      const p = resolve(dirname(file), m[1] || m[2]);
      if (existsSync(p)) walk(p);
    }
  };
  walk(join(WEB, 'js', 'main.js'));
  const rel = [...seen].map(p => p.slice(WEB.length + 1).replace(/\\/g, '/'));
  const sw = readFileSync(join(WEB, 'sw.js'), 'utf8');
  const shell = new Set([...sw.matchAll(/'([^']+)'/g)].map(m => m[1]));
  assert.deepEqual(rel.filter(f => !shell.has(f)), [], 'modules missing from the offline shell');
  // The asr worker is started by URL, not imported, so it is listed by hand.
  const listed = [...shell].filter(s => s.includes('.') && !s.startsWith('http'));
  assert.deepEqual(listed.filter(s => !onDisk(s)), [], 'shell entries that do not exist');
});

// The role for a trip's staff lines (matches course.js TRIP_ROLE).
function TRIP_ROLE_OF(t) {
  return { T1: 'konbini', T2: 'konbini', T3: 'cafe', T4: 'konbini', T5: 'station', T6: 'station', T7: 'hotel', T8: 'daru' }[t.id];
}

test('a trip line borrowed from a scene is spoken by Daru there, and your country is Malaysia', async () => {
  const { realClip } = await load('../io/voice.js');
  for (const ja of ['どちらから きましたか', 'にほんごが じょうずですね']) {
    const url = clips(ja, 'daru')[0].url, sc = REAL.find(s => url.includes(s.id)), i = sc.lines.findIndex((_, n) => realClip(sc.id, n).url === url);
    assert.equal(sc.lines[i]?.[0], 'd', ja);
  }
  for (const s of REAL) s.lines.forEach((_, i) => assert.ok(onDisk(realClip(s.id, i).url)));
  assert.ok(!JSON.stringify(REAL).includes('中国'));
});
