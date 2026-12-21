// Hands-free capture: open the mic, wait for speech, stop after 0.8 s of silence (6 s at most once speaking).
// Returns 16 kHz mono samples, or null when nothing was said. The stream is kept open between takes.
let stream = null, ctx = null;
export const usable = () => !!navigator.mediaDevices?.getUserMedia;
export async function open() {
  if (stream) return true;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); return true; }
  catch { stream = null; return false; }
}
export function close() { stream?.getTracks().forEach(t => t.stop()); stream = null; ctx?.close().catch(() => {}); ctx = null; }
const SIL = 0.8, MAX = 6, WAIT = 8;
export function listen({ onStart, onLevel, signal } = {}) {
  return new Promise(async resolve => {
    if (!stream && !(await open())) return resolve({ error: 'blocked' });
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    const src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(2048, 1, 1), sr = ctx.sampleRate;
    const chunks = []; let t = 0, floor = 0.01, calib = 0, started = -1, lastLoud = 0, done = false;
    const finish = ok => { if (done) return; done = true; node.disconnect(); src.disconnect(); resolve(ok ? { pcm: down(chunks, sr) } : { pcm: null }); };
    signal?.addEventListener('abort', () => finish(false));
    node.onaudioprocess = e => {
      const x = e.inputBuffer.getChannelData(0); let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
      const rms = Math.sqrt(s / x.length), dt = x.length / sr; t += dt; onLevel?.(Math.min(1, rms * 12));
      if (t < 0.3) { floor = Math.max(floor, rms * 1.0); calib++; chunks.push(new Float32Array(x)); return; }
      const loud = rms > Math.max(0.015, floor * 2.2);
      chunks.push(new Float32Array(x)); if (chunks.length > 8 && started < 0) chunks.shift(); // keep a short lead-in
      if (loud) { lastLoud = t; if (started < 0) { started = t; onStart?.(); } }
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
