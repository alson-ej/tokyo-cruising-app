// How close was what the speech model heard to the line? Character similarity on kana and kanji forms.
const PUNCT = /[\s。、！？!?,.「」『』…・〜~ー－-]/g;
// The speech check writes counting words with digits: 2つ is ふたつ.
const COUNT = ['', 'ひとつ', 'ふたつ', 'みっつ', 'よっつ', 'いつつ', 'むっつ', 'ななつ', 'やっつ', 'ここのつ'];
// It also writes 100円 for 百円 and 下さい for ください. A right answer must not lose points for spelling.
const DIGIT = '〇一二三四五六七八九', PLACE = ['', '十', '百', '千'];
const four = n => [...String(n)].map((c, i, a) => { const p = a.length - 1 - i; return c === '0' ? '' : (c === '1' && p ? '' : DIGIT[c]) + PLACE[p]; }).join('');
export const kanjiNumber = d => { const n = Number(d); return d.length > 8 || (d.length > 1 && d[0] === '0') ? d : n === 0 ? '〇' : (n >= 1e4 ? four(Math.floor(n / 1e4)) + '万' : '') + four(n % 1e4); };
const SPELL = [['下さい', 'ください'], ['美味しい', 'おいしい'], ['有難う', 'ありがとう'], ['有り難う', 'ありがとう'], ['済みません', 'すみません'], ['真っ直ぐ', 'まっすぐ'], ['真っすぐ', 'まっすぐ'], ['何処', 'どこ'], ['ご馳走様', 'ごちそうさま'], ['ごちそう様', 'ごちそうさま'], ['頂きます', 'いただきます'], ['宜しく', 'よろしく'], ['御願い', 'お願い']];
const spell = s => SPELL.reduce((a, [k, v]) => a.split(k).join(v), s);
export const norm = s => spell(String(s ?? '').normalize('NFKC')).replace(/(?<=\d),(?=\d{3})/g, '').replace(/(?<!\d)([1-9])つ/g, (_, n) => COUNT[n]).replace(/\d+/g, kanjiNumber).replace(PUNCT, '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
export function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[b.length];
}
const sim = (h, w) => { const a = norm(h), b = norm(w); return a && b ? Math.max(0, 1 - lev(a, b) / Math.max(a.length, b.length)) : 0; };
// Forms: kana (ja), kanji (kj), and kanji-anywhere (kja).
export const score = (heard, l) => Math.max(...[l.ja, l.kj, l.kja].filter(Boolean).map(w => sim(heard, w)));
// Very short words (up to 3 kana) are often misheard by one sound even when said well, so they need less.
export const verdict = (s, ja = '') => { const n = norm(ja).length, short = n > 0 && n <= 3; return s >= (short ? 0.6 : 0.8) ? 'good' : s >= (short ? 0.3 : 0.5) ? 'near' : 'miss'; };
// A line can have several right answers (target.also): judge by the closest one. short: be kinder to very short words.
const RANK = { good: 2, near: 1, miss: 0 };
export const best = (heard, t, short = true) => [t, ...(t.also || [])].map(to => { const s = score(heard, to); return { s, v: verdict(s, short ? to.ja : ''), to }; }).reduce((a, b) => RANK[b.v] > RANK[a.v] || (b.v === a.v && b.s > a.s) ? b : a);
// Mark each character of the target: ok if it lines up with what was heard.
export function diff(heard, want) {
  const a = [...norm(heard)], b = [...String(want ?? '').normalize('NFKC').replace(PUNCT, '')], bn = b.map(c => norm(c) || c);
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === bn[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ok = new Array(m).fill(false); let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === bn[j]) { ok[j] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  return b.map((c, k) => ({ c, ok: ok[k] }));
}
