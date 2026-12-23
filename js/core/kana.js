// Typing and comparing kana. Letters typed on a normal keyboard turn into kana as you type.
const M = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お', '-': 'ー' };
const ROWS = { k: 'かきくけこ', g: 'がぎぐげご', s: 'さしすせそ', z: 'ざじずぜぞ', t: 'たちつてと', d: 'だぢづでど', n: 'なにぬねの', h: 'はひふへほ', b: 'ばびぶべぼ', p: 'ぱぴぷぺぽ', m: 'まみむめも', r: 'らりるれろ' };
for (const c in ROWS) {
  [...'aiueo'].forEach((v, i) => { M[c + v] = ROWS[c][i]; });
  if ('kgnhbpmr'.includes(c)) Object.entries({ ya: 'ゃ', yu: 'ゅ', yo: 'ょ' }).forEach(([y, k]) => { M[c + y] = ROWS[c][1] + k; });
}
Object.assign(M, { ya: 'や', yu: 'ゆ', yo: 'よ', wa: 'わ', wo: 'を', shi: 'し', chi: 'ち', tsu: 'つ', fu: 'ふ', ji: 'じ', sha: 'しゃ', shu: 'しゅ', sho: 'しょ', cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', ja: 'じゃ', ju: 'じゅ', jo: 'じょ', fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ', dhi: 'でぃ', thi: 'てぃ', she: 'しぇ', je: 'じぇ', che: 'ちぇ', xtu: 'っ', xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ' });

export function toKana(s, done = false) {
  s = String(s).normalize('NFKC').toLowerCase();
  let o = '', i = 0;
  while (i < s.length) {
    const c = s[i], n = s[i + 1];
    if (c === "'") { i++; continue; }
    if (c === 'n' && n === 'n') {
      const after = s[i + 2];
      if (after == null && !done) return o + 'nn';
      o += 'ん'; i += /[aiueoy]/.test(after || '') ? 1 : 2; continue;
    }
    if (c === 'n' && n == null) { o += done ? 'ん' : 'n'; i++; continue; }
    if (c === 'n' && !/[aiueoy]/.test(n)) { o += 'ん'; i += n === "'" ? 2 : 1; continue; }
    if (/[bcdfghjkmpqrstvwxyz]/.test(c) && (n === c || (c === 't' && n === 'c'))) { o += 'っ'; i++; continue; }
    const len = [3, 2, 1].find(l => M[s.slice(i, i + l)]);
    if (len) { o += M[s.slice(i, i + len)]; i += len; } else { o += c; i++; }
  }
  return o;
}
export const hira = s => String(s).replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
// One key for a line whatever its spacing, punctuation or script.
export const key = s => hira(String(s ?? '').normalize('NFKC').replace(/\([^)]*\)/g, '')).replace(/[\s、。,.!?「」・〜~]/g, '');
const long = s => s.replace(/(.)ー/g, (_, c) => c + 'ー');
// The sound a learner types for one kana: any keyboard spelling, and ぢ/づ/を by how they sound.
const heard = s => key(toKana(String(s).trim(), true)).replace(/ぢ/g, 'じ').replace(/づ/g, 'ず').replace(/を/g, 'お');
export const sameSound = (typed, kana) => { const a = heard(typed); return a !== '' && a === heard(kana); };
const RO = { し: 'shi', ち: 'chi', つ: 'tsu', ふ: 'fu', じ: 'ji', ぢ: 'ji', づ: 'zu', を: 'o', ん: 'n' };
export function romaji(kana) {
  const k = hira(kana); if (RO[k]) return RO[k];
  if (k.length === 2) { const v = { ゃ: 'a', ゅ: 'u', ょ: 'o' }[k[1]], b = romaji(k[0]); return b.slice(0, -1) + (/^(sh|ch|j)i$/.test(b) ? '' : 'y') + v; }
  return Object.keys(M).find(r => M[r] === k) || '';
}
export const sameAnswer = (typed, expected) => { const a = long(key(toKana(typed, true))); return a !== '' && a === long(key(expected)); };
