// One part as a queue of steps. New items: teach, recall after 2 others, recall again 6 later.
// A miss or "don't know" plays the line and asks you to say it back (copy), then the item returns 3 later.
// Two misses on the same step and it moves on: the word comes back tomorrow, so nobody gets stuck on one word.
// With mix (words and phrases): teach once, recall once in a shuffled order, old words placed in between.
const GAP1 = 2, GAP2 = 6, BACK = 3;
function order(items) {
  const q = [], wait = [];
  const flush = all => { wait.sort((a, b) => a.at - b.at); while (wait.length && (all || wait[0].at <= q.length)) { const w = wait.shift(); q.push(w.step); if (w.next) wait.push({ at: q.length + GAP2, step: w.next }); } };
  items.forEach((item, i) => {
    flush(false);
    if (item.isNew) { q.push({ i, mode: 'teach' }); wait.push({ at: q.length + GAP1, step: { i, mode: 'recall' }, next: { i, mode: 'recall' } }); }
    else q.push({ i, mode: 'recall' });
  });
  flush(true);
  return q;
}
const any = a => a[Math.floor(Math.random() * a.length)];
function mixed(items) {
  const q = [], open = [], fresh = [], old = [];
  items.forEach((x, i) => (x.isNew ? fresh : old).push(i)); old.sort(() => Math.random() - .5);
  const recall = i => { q.push({ i, mode: 'recall' }); const k = open.findIndex(o => o.i === i); if (k >= 0) open.splice(k, 1); };
  while (fresh.length || open.length || old.length) {
    const n = q.length, taught = k => q[n - k]?.mode === 'teach', ready = open.filter(o => n - o.at > (fresh.length ? GAP1 : 1));
    if (!fresh.length && !old.length) { // the last ones: not in the order they were taught
      const near = open.filter(o => n - o.at > 1), pool = near.length ? near : open;
      recall(any(pool.length > 1 && taught(1) ? pool.slice(1) : pool).i);
    } else if (ready.length && (taught(1) || !fresh.length)) recall(any(ready).i);
    else if (old.length && (taught(1) && taught(2) || !fresh.length || open.length >= 3)) recall(old.shift());
    else if (fresh.length && open.length < 3) { const i = fresh.shift(); open.push({ i, at: n }); q.push({ i, mode: 'teach' }); }
    else recall(any(ready.length ? ready : open).i);
  }
  return q;
}
// Three or more new words are never asked in the order they were taught.
function shuffled(items) {
  let q; const is = m => q.filter(s => s.mode === m && items[s.i].isNew).map(s => s.i);
  for (let k = 0; k < 30; k++) { q = mixed(items); const t = is('teach'); if (t.length < 3 || t.join() !== is('recall').join()) break; }
  return q;
}
export function makeQueue(items, saved, { mix = false } = {}) {
  const s = saved || { q: (mix ? shuffled : order)(items), at: 0, help: [] };
  const put = (step, gap) => s.q.splice(Math.min(s.at + 1 + gap, s.q.length), 0, step);
  return {
    get now() { const st = s.q[s.at]; return st ? { ...st, item: items[st.i] } : null; },
    get done() { return s.at >= s.q.length; },
    get progress() { return s.q.length ? s.at / s.q.length : 1; },
    get needHelp() { return [...new Set(s.help)].map(i => items[i]); },
    answer(r) {
      const st = s.q[s.at]; if (!st) return;
      if (r === 'miss' || r === 'dunno') {
        s.help.push(st.i);
        if (st.mode === 'recall') { if (!st.again) put({ i: st.i, mode: 'recall', again: true }, BACK); put({ i: st.i, mode: 'copy' }, 0); }
        else if (!st.again) put({ ...st, again: true }, 0); // teach or copy once more
      }
      s.at++;
    },
    toJSON() { return s; },
  };
}
makeQueue.fromJSON = (saved, items = []) => makeQueue(items, saved);
