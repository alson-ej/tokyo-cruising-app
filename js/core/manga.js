// The "use it for real" page after a part: always four panels.
// 1 the place, 2 you say what you learned, 3 the other person answers, 4 Daru wraps up.
// Lines are only ones that have recordings, so every bubble can be heard.
// Returns [{who: 'her'|'you'|'daru', lines: [ja...], cap?}].
export const DARU_END = { great: 'すごいね', good: 'いいね', ok: 'がんばって' };

export function fourPanels(part, { place = '', score = 1 } = {}) {
  let talk = part.manga ? part.manga.map(l => ({ who: l.who === 'you' ? 'you' : 'her', ja: l.ja })) : [];
  if (!talk.length) {
    const h = part.listen?.[0];
    if (h) talk = [{ who: 'her', ja: h.ja }, { who: 'you', ja: h.reply.ja }, ...(part.listen[1] ? [{ who: 'her', ja: part.listen[1].ja }] : [])];
    else talk = (part.learn || []).slice(0, 2).map(x => ({ who: 'you', ja: x.ja }));
  }
  const iy = Math.max(0, talk.findIndex(l => l.who === 'you'));
  const take = (from, who, max) => { const out = []; for (let i = from; i < talk.length && out.length < max && talk[i].who === who; i++) out.push(talk[i].ja); return out; };
  const p1 = talk.slice(Math.max(0, iy - 2), iy).filter(l => l.who === 'her').map(l => l.ja);
  const p2 = take(iy, 'you', 2);
  const after = iy + p2.length;
  const iHer = talk.findIndex((l, i) => i >= after && l.who === 'her');
  const p3 = iHer >= 0 ? take(iHer, 'her', 2) : [];
  const end = score >= .9 ? DARU_END.great : score >= .6 ? DARU_END.good : DARU_END.ok;
  return [
    { who: 'her', lines: p1, cap: place },
    { who: 'you', lines: p2 },
    { who: 'her', lines: p3 },
    { who: 'daru', lines: [end] },
  ];
}
