// Hands-free capture: open the mic, wait for speech, stop after 0.8 s of silence (6 s at most once speaking).
// Returns 16 kHz mono samples, or null when nothing was said. The stream is kept open between takes.
import { recording } from './audio.js';
let stream = null, ctx = null, opening = null, take = null;
export const usable = () => !!navigator.mediaDevices?.getUserMedia;
const live = () => !!stream?.getAudioTracks().some(t => t.readyState === 'live');
const WHY = { NotAllowedError: 'blocked', SecurityError: 'blocked', NotFoundError: 'missing', NotReadableError: 'busy', AbortError: 'busy' };
// Resolves to '' when the mic is open, or why it isn't: blocked, missing, busy, failed.
export function open() {
  if (live()) return Promise.resolve('');
  return opening ??= (async () => {
    close(); recording(true);
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); return ''; }
    catch (e) { console.error('mic:', e.name, e.message); recording(false); return WHY[e.name] || 'failed'; }
    finally { opening = null; }
  })();
}
export function close() { take?.(); recording(false); stream?.getTracks().forEach(t => t.stop()); stream = null; ctx?.close().catch(() => {}); ctx = null; }
const SIL = 0.8, PAUSE = 0.35, MAX = 6, WAIT = 8, DEAD = 4;
// onPause(samples so far, stop now): a short pause, so the check can start early. onResume: still talking after all.
export function listen({ onStart, onLevel, onPause, onResume, signal } = {}) {
  return new Promise(async resolve => {
    const why = await open(); if (why) return resolve({ error: why });
    if (signal?.aborted) { if (!take) close(); return resolve({ pcm: null }); } // you left while the phone was asking
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {}); // not awaited: it can wait forever
    const src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(2048, 1, 1), sr = ctx.sampleRate;
    const chunks = []; let t = 0, floor = 0.01, calib = 0, started = -1, lastLoud = 0, done = false, paused = false;
    const finish = ok => { if (done) return; done = true; clearTimeout(dead); if (take === drop) take = null; node.disconnect(); src.disconnect(); resolve(ok === 'dead' ? { error: 'failed' } : ok ? { pcm: down(chunks, sr) } : { pcm: null }); };
    const drop = () => finish(false); take?.(); take = drop;
    const dead = setTimeout(() => { if (!t) { finish('dead'); close(); } }, DEAD * 1000); // open, but no sound ever arrives
    signal?.addEventListener('abort', () => finish(false));
    node.onaudioprocess = e => {
      const x = e.inputBuffer.getChannelData(0); let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
      const rms = Math.sqrt(s / x.length), dt = x.length / sr; t += dt; onLevel?.(Math.min(1, rms * 12));
      if (t < 0.3) { floor = Math.min(0.02, Math.max(floor, rms)); calib++; chunks.push(new Float32Array(x)); return; }
      const loud = rms > Math.max(0.015, floor * 2.2);
      chunks.push(new Float32Array(x)); if (chunks.length > 8 && started < 0) chunks.shift(); // keep a short lead-in
      if (loud) { lastLoud = t; if (paused) { paused = false; onResume?.(); } if (started < 0) { started = t; onStart?.(); } }
      if (started >= 0 && !paused && t - lastLoud > PAUSE) { paused = true; onPause?.(down(chunks, sr), () => { if (paused) finish(true); }); }
      if (started >= 0 && (t - lastLoud > SIL || t - started > MAX)) finish(true);
      else if (started < 0 && t > WAIT) finish(false);
    };
    src.connect(node); node.connect(ctx.destination);
  });
}
function down(chunks, sr) {
  const n = chunks.reduce((a, c) => a + c.length, 0), all = new Float32Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  if (sr === 16000) return all;
  const r = sr / 16000, out = new Float32Array(Math.floor(n / r));
  for (let i = 0; i < out.length; i++) { const a = Math.floor(i * r), b = Math.min(n, Math.floor((i + 1) * r)); let s = 0; for (let j = a; j < b; j++) s += all[j]; out[i] = s / Math.max(1, b - a); }
  return out;
}
