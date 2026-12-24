// Sound: recorded clips, effects and music through one AudioContext (works on iPhone after a tap).
let ac = null, cur = null, turn = 0, musicEl = null;
const cache = new Map();
const ctx = () => ac ??= new (window.AudioContext || window.webkitAudioContext)();
// iPhone audio mode. Safari refuses the mic in 'playback', so recording switches it and taps must not switch it back.
let rec = false;
const mode = () => { try { if (navigator.audioSession) navigator.audioSession.type = rec ? 'play-and-record' : 'playback'; } catch { /* old browser */ } };
export function recording(on) { rec = on; mode(); }
export async function unlock() {
  const c = ctx(); mode();
  if (c.state !== 'running') await c.resume().catch(() => {});
}
const load = url => { if (!cache.has(url)) cache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then(b => ctx().decodeAudioData(b)).catch(e => { cache.delete(url); throw e; })); return cache.get(url); };
// How loud a clip is, in steps of 40 ms, and its length. seg as in play().
export async function shape(url, seg = null) {
  const b = await load(url), x = b.getChannelData(0), sr = b.sampleRate, a = Math.floor((seg?.[0] || 0) * sr), z = seg?.[1] ? Math.min(x.length, a + Math.floor(seg[1] * sr)) : x.length, w = Math.floor(sr * .04), loud = [];
  for (let i = a; i < z; i += w) { let s = 0, n = 0; for (let j = i; j < Math.min(z, i + w); j += 4) { s += x[j] * x[j]; n++; } loud.push(Math.sqrt(s / (n || 1))); }
  return { loud, sec: (z - a) / sr };
}
let heard = () => {}; // told (clip, seconds played so far) when a clip starts, and (null) when it ends
export const onPlay = f => { heard = f; };
export const warm = urls => urls.filter(Boolean).forEach(u => load(u).catch(() => {}));
export function stop() { turn++; if (cur) { try { cur.stop(); } catch { /* ended */ } cur = null; } }
// Play a clip; resolves when it ends (or is stopped). seg = [start, len] inside a packed file.
export async function play(url, { rate = 1, seg = null } = {}) {
  if (!url) return false; stop(); const me = turn;
  try {
    const buf = await load(url); if (me !== turn) return false;
    if (ctx().state !== 'running') ctx().resume().catch(() => {}); // the phone can pause sound when the mic opens
    const s = ctx().createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.connect(ctx().destination); cur = s;
    const [st, len] = seg || [0, 0];
    const t0 = ctx().currentTime; heard({ url, seg }, () => (ctx().currentTime - t0) * rate);
    return await new Promise(ok => { s.onended = () => { if (cur === s || me !== turn && !cur) heard(null); ok(me === turn); }; len ? s.start(0, st, len) : s.start(0, st); });
  } catch { return false; }
}
export async function sequence(list, gap = 350) { for (const x of list) { const ok = await play(x.url, x); if (!ok) return false; await new Promise(r => setTimeout(r, gap)); } return true; }
export function sfx(name, vol = 0.5) {
  if (!ac || ac.state !== 'running') return;
  load(`assets/sfx/${name}.mp3`).then(b => { const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g).connect(ac.destination); s.start(); }).catch(() => {});
}
export function music(on) {
  if (on) { musicEl ??= Object.assign(new Audio('assets/music/lofi.mp3'), { loop: true, volume: 0.18 }); musicEl.play().catch(() => {}); }
  else musicEl?.pause();
}
export const duck = on => { if (musicEl) musicEl.volume = on ? 0.05 : 0.18; };
