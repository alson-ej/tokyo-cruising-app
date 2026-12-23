// Whisper always listens to 30 seconds, even for one word. This edits the listening half of the model as it loads so it accepts
// shorter sound: its table of 1500 positions is cut to the length that comes in. Nothing else in the model changes.
const enc = new TextEncoder(), dec = new TextDecoder();
const join = a => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const num = n => { const o = []; do { o.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return Uint8Array.from(o); };
const field = (f, body) => { const b = typeof body === 'string' ? enc.encode(body) : body; return join([num(f * 8 + 2), num(b.length), b]); };
const int = (f, v) => join([num(f * 8), num(v)]);
// Fields of a protobuf message: {f, a: start of the tag, b: start of the body, z: end, v: number}.
function* walk(u, i = 0, end = u.length) {
  const v = () => { let n = 0, m = 1, c; do { c = u[i++]; n += (c & 127) * m; m *= 128; } while (c & 128); return n; };
  while (i < end) { const a = i, t = v(), w = t & 7, f = t >>> 3; let b = i, x;
    if (w === 0) x = v(); else if (w === 2) { const n = v(); b = i; i += n; } else if (w === 5) i += 4; else if (w === 1) i += 8; else throw new Error('not a model file');
    yield { f, w, a, b, z: i, v: x }; }
}
const text = (u, x) => dec.decode(u.subarray(x.b, x.z));
const node = (op, ins, out) => field(1, join([...ins.map(n => field(1, n)), field(2, out), field(3, 'tc_' + op), field(4, op)]));
const list = (name, n) => field(5, join([int(1, 1), int(2, 7), int(7, n), field(8, name)])); // a one-number int64 list
export const MARK = 'tc_positions';
export function shorten(u) {
  const graph = [...walk(u)].find(x => x.f === 7), parts = [...walk(u, graph.b, graph.z)]; let table = '';
  for (const p of parts) if (p.f === 5) { const dims = []; let name = ''; for (const x of walk(u, p.b, p.z)) { if (x.f === 1) x.w === 0 ? dims.push(x.v) : dims.push(...unpack(u, x)); if (x.f === 8) name = text(u, x); } if (dims.length === 2 && dims[0] === 1500) table = name; if (name === 'tc_zero') return u; }
  if (!table) throw new Error('no position table');
  const out = []; let hit = 0;
  for (const p of parts) {
    const fs = p.f === 1 ? [...walk(u, p.b, p.z)] : [], ins = fs.filter(x => x.f === 1).map(x => text(u, x));
    if (!ins.includes(table)) { out.push(u.subarray(p.a, p.z)); continue; }
    hit++; const sound = ins.find(n => n !== table);
    out.push(node('Shape', [sound], 'tc_shape'), node('Gather', ['tc_shape', 'tc_one'], 'tc_len'), node('Slice', [table, 'tc_zero', 'tc_len', 'tc_zero'], MARK),
      field(1, join(fs.map(x => x.f === 1 && text(u, x) === table ? field(1, MARK) : u.subarray(x.a, x.z)))));
  }
  if (hit !== 1) throw new Error('position table used ' + hit + ' times');
  out.push(list('tc_zero', 0), list('tc_one', 1));
  return join([u.subarray(0, graph.a), field(7, join(out)), u.subarray(graph.z)]);
}
function unpack(u, x) { const o = []; let i = x.b; while (i < x.z) { let n = 0, m = 1, c; do { c = u[i++]; n += (c & 127) * m; m *= 128; } while (c & 128); o.push(n); } return o; }
