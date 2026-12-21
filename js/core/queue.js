// One part as a queue of steps. New items: teach, recall after 2 others, recall again 6 later.
// A miss or "don't know" plays the line and asks you to say it back (copy), then the item returns 3 later.
// The part is done only when every step has been passed.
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
export function makeQueue(items, saved) {
  const s = saved || { q: order(items), at: 0, help: [] };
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
        if (st.mode === 'recall') { put({ i: st.i, mode: 'recall' }, BACK); put({ i: st.i, mode: 'copy' }, 0); }
        else put({ ...st }, 0); // teach or copy again until said
      }
      s.at++;
    },
    toJSON() { return s; },
  };
}
makeQueue.fromJSON = (saved, items = []) => makeQueue(items, saved);
