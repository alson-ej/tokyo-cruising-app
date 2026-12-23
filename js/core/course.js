// The course: turns lesson, trip and scene data into small parts.
// Trip topics come in chunks of 3 phrases; lesson units in chunks of 3 words, the pattern in chunk 0.
import { PACKS, UNITS } from '../data/lessons.js';
import { TRIP } from '../data/trip.js';
import { SCENES } from '../data/scenes.js';
import { REAL } from '../data/real.js';
import { WORDS, LINES } from '../data/zh.js';
import { KANA, KANA_TIP, kanaSet } from '../data/kana.js';
import { key } from './kana.js';
import { kanjiOf, kanjiAll, wordKanji } from './forms.js';

export const TRIP_CHUNK = 3, WORD_CHUNK = 3;
// Which realistic scene rewards each trip topic, and who speaks in it.
export const TRIP_SCENE = { T1: 'konbini', T2: 'konbini', T3: 'restaurant', T4: 'konbini', T5: 'station', T6: 'directions', T7: 'hotel', T8: 'smalltalk' };
export const TRIP_ROLE = { T1: 'konbini', T2: 'konbini', T3: 'cafe', T4: 'konbini', T5: 'station', T6: 'station', T7: 'hotel', T8: 'daru' };
export const LESSON_UNITS = UNITS.filter(u => PACKS[u.id]).map(u => u.id);
export const TRIP_UNITS = TRIP.map(t => t.id);

// An item: what you hear, see and must say.
// Everyday Japanese writes these in kana; show them that way.
const KANA_USUAL = [['今日は', 'こんにちは'], ['済みません', 'すみません'], ['有難う', 'ありがとう'], ['下さい', 'ください'], ['真っ直ぐ', 'まっすぐ'], ['ご馳走様', 'ごちそうさま'], ['美味しい', 'おいしい']];
export const plain = s => s ? KANA_USUAL.reduce((a, [k, v]) => a.split(k).join(v), s) : s;
export function item(ja, en, extra = {}) {
  const w = WORDS[ja], l = LINES[ja];
  const kj = plain(extra.kj || w?.kj || wordKanji(ja) || kanjiOf(ja));
  return {
    ja, en: en || '', kj: kj !== ja ? kj : '', kja: kanjiAll(ja),
    zh: w?.zh || l?.zh || '', zhSrc: w?.zh ? (w.src === 'jpgramma' ? 'jpgramma' : 'wiktionary') : l?.zh ? (l.src === 'draft' ? 'draft' : 'tatoeba') : '',
    ex: w?.ex || null, ...extra, kj: kj !== ja ? kj : "", id: (extra.type || 'line') + ':' + key(ja),
  };
}

const partOf = (n, span, of) => span > 1 ? `parts ${n + 1} and ${n + 2} of ${of}` : `part ${n + 1} of ${of}`;
export function tripChunks(id) { const t = TRIP.find(x => x.id === id); return t ? Math.ceil(t.say.length / TRIP_CHUNK) : 0; }
export function lessonChunks(id) { const p = PACKS[id]; return p ? Math.ceil(p.words.length / WORD_CHUNK) : 0; }

// span: how many chunks in a row make this part (2 = six words).
export function tripPart(id, n, span = 1) {
  const t = TRIP.find(x => x.id === id); if (!t || n >= tripChunks(id)) return null;
  const learn = t.say.slice(n * TRIP_CHUNK, (n + span) * TRIP_CHUNK).map(x => item(x[0], x[1], { kj: x[2], type: 'phrase', isNew: true }));
  const last = n + span >= tripChunks(id);
  // Listen and answer: staff lines at real speed; your reply must match.
  const listen = last ? t.hear.filter(h => h[2]).map(h => ({ ...item(h[0], h[1], { type: 'hear' }), role: TRIP_ROLE[id], reply: item(h[2], '', { type: 'phrase' }) })) : [];
  return { kind: 'trip', unit: id, node: n, span, title: t.title, sub: `${t.jp} · ${partOf(n, span, tripChunks(id))}`, learn, build: [], listen, scene: last ? TRIP_SCENE[id] : null, manga: null, newWords: learn.length, patterns: 0 };
}

export function lessonPart(id, n, span = 1) {
  const p = PACKS[id]; if (!p || n >= lessonChunks(id)) return null;
  const learn = p.words.slice(n * WORD_CHUNK, (n + span) * WORD_CHUNK).map(w => item(w.jp, w.en, { type: 'word', isNew: true }));
  const taught = new Set(p.words.slice(0, (n + span) * WORD_CHUNK).map(w => key(w.jp)));
  const ok = s => (s.tokens || []).every(t => taught.has(key(t)) || t.length <= 2 || PACKS_KNOWN.has(key(t)));
  const build = p.sentences.filter(ok).slice(n * 2, (n + span) * 2).map(s => item(s.kana || s.jp, s.en, { type: 'sentence', tokens: s.tokens }));
  const tip = n === 0 ? { pattern: p.tip.pattern || '', text: p.tip.explanation.slice(0, 2), examples: p.tip.examples.slice(0, 1).map(e => item(e.jp, e.en, { type: 'sentence' })) } : null;
  const scenes = SCENES[id] || [], manga = scenes.length ? scenes[Math.min(n + span - 1, scenes.length - 1)] : null;
  return { kind: 'lesson', unit: id, node: n, span, title: p.title, sub: `Lesson ${LESSON_UNITS.indexOf(id) + 1} · ${partOf(n, span, lessonChunks(id))}`, tip, learn, build, listen: [], scene: null, manga, newWords: learn.length, patterns: tip ? 1 : 0 };
}
// Starting from zero: everyday phrases learned by ear, a few a day alongside kana.
export const EAR = [['T1', 'Say hello'], ['T8', 'Small talk'], ['T3', 'Eating out']];
export function earPart(id, n) {
  const p = tripPart(id, n); if (!p) return null;
  return { ...p, ear: true, title: EAR.find(e => e[0] === id)?.[1] || p.title, sub: `${p.learn.length} spoken words, by ear`, listen: [], scene: null };
}
export function nextEar(prog, count = 3) {
  const out = [];
  for (const [u] of EAR) for (let n = prog?.[u] || 0; n < tripChunks(u) && out.length < count; n++) out.push(earPart(u, n));
  return out;
}
// Kana. The id keeps the script, so あ and ア are separate cards.
export const kanaItem = (c, isNew = false) => ({ id: 'kana:' + c, ja: c, kj: '', en: '', zh: '', type: 'kana', isNew });
export function kanaPart(id) {
  const u = KANA.find(k => k.id === id); if (!u) return null;
  const set = kanaSet(u), tip = KANA_TIP[id];
  return { kind: 'kana', unit: id, node: 0, title: u.title, sub: 'Look, listen, type it', tip: tip ? { ...tip, examples: [] } : null, learn: set.map(c => kanaItem(c, true)), build: [], listen: [], scene: null, manga: null, plain: true, newWords: 0, patterns: 0 };
}
export const kanaCheck = id => { const p = kanaPart(id); return p && { ...p, kind: 'kcheck', title: 'Quick check', sub: `${p.title} again`, tip: null, learn: p.learn.map(x => ({ ...x, isNew: false })) }; };
export const nextKana = prog => { const u = KANA.find(k => !prog?.[k.id]); return u ? kanaPart(u.id) : null; };
export const kanaDone = prog => KANA.filter(k => prog?.[k.id]).length;
export const lessonsDone = prog => LESSON_UNITS.filter(u => (prog?.[u] || 0) >= lessonChunks(u)).length;

// Words from earlier lessons count as known for sentence building.
const PACKS_KNOWN = new Set(Object.values(PACKS).flatMap(p => p.words.map(w => key(w.jp))));

export const realScene = id => REAL.find(s => s.id === id) || null;
export const SCENE_LIST = REAL.map(s => ({ id: s.id, title: s.title, who: s.who, lines: s.lines.length }));

// Next unfinished parts, in course order.
export function nextParts(kind, prog, count = 6, span = 1) {
  const units = kind === 'trip' ? TRIP_UNITS : LESSON_UNITS, chunks = kind === 'trip' ? tripChunks : lessonChunks, make = kind === 'trip' ? tripPart : lessonPart;
  const out = [];
  for (const u of units) for (let n = (prog?.[u] || 0); n < chunks(u) && out.length < count; n += span) out.push(make(u, n, Math.min(span, chunks(u) - n)));
  return out;
}
export const totals = () => ({
  trip: TRIP.reduce((a, t) => a + t.say.length, 0),
  lesson: LESSON_UNITS.reduce((a, u) => a + PACKS[u].words.length, 0),
});
