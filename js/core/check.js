// How close was what the speech model heard to the line? Character similarity on kana and kanji forms.
const PUNCT = /[\s。、！？!?,.「」『』…・〜~ー－-]/g;
export const norm = s => String(s ?? '').normalize('NFKC').replace(PUNCT, '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
export function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[b.length];
}
const sim = (h, w) => { const a = norm(h), b = norm(w); return a && b ? Math.max(0, 1 - lev(a, b) / Math.max(a.length, b.length)) : 0; };
// Forms: kana (ja), kanji (kj), and kanji-anywhere (kja).
export const score = (heard, l) => Math.max(...[l.ja, l.kj, l.kja].filter(Boolean).map(w => sim(heard, w)));
export const verdict = s => s >= 0.8 ? 'good' : s >= 0.5 ? 'near' : 'miss';
// Mark each character of the target: ok if it lines up with what was heard.
export function diff(heard, want) {
  const a = [...norm(heard)], b = [...String(want ?? '').normalize('NFKC').replace(PUNCT, '')], bn = b.map(c => norm(c) || c);
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === bn[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ok = new Array(m).fill(false); let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === bn[j]) { ok[j] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  return b.map((c, k) => ({ c, ok: ok[k] }));
}
