// Talk to the Whisper worker, and pick the fastest way this phone can run it.
// The graphics chip is tried first and must get a known recording right; if it can't, or the app dies trying, the processor is used.
let w = null, n = 0, ok = false, mode = 'cpu', getting = null; const wait = new Map(), watch = new Set();
const mem = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const PICK = 'tc-asr2', GOT = 'tc-asr-got', TEST = { url: 'assets/real/konbini-05.mp3', has: /お(願|ねが)い/ }, SLOW = 3500;
const worker = () => {
  if (w) return w;
  w = new Worker(new URL('./asr-worker.js', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }) => { const h = wait.get(data.id); if (!h) return; if (data.progress != null) return h.progress?.(data.progress); wait.delete(data.id); data.error ? h.no(new Error(data.error)) : h.ok(data); };
  w.onerror = e => { reset(new Error(e.message || 'worker failed')); };
  return w;
};
function reset(e = new Error('restarted')) { w?.terminate(); w = null; ok = false; for (const h of wait.values()) h.no(e); wait.clear(); }
const ask = (pcm, progress) => new Promise((resolve, no) => { const id = ++n; wait.set(id, { ok: resolve, no, progress }); const copy = pcm && pcm.slice(); worker().postMessage({ id, pcm: copy, mode }, copy ? [copy.buffer] : []); });
const tell = p => watch.forEach(f => f(p));
export const isReady = () => ok;
export const downloaded = () => mem.get(GOT) === '1';
export const how = () => mode;
// How long the last checks took, so a slow phone can be reported with a number.
const TOOK = 'tc-asr-ms', times = [];
export const speed = () => mem.get(TOOK) || '';

async function sample() {
  const b = await (await fetch(TEST.url)).arrayBuffer(), c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 16000, 16000);
  return (await c.decodeAudioData(b)).getChannelData(0);
}
async function tryGpu() {
  const pick = mem.get(PICK) || '';
  if (pick === 'cpu' || !navigator.gpu || !(await navigator.gpu.requestAdapter().catch(() => null))) return false;
  if (pick === 'try2') { mem.set(PICK, 'cpu'); return false; } // the app closed twice while trying
  mode = 'gpu';
  try {
    await ask(null, tell);
    if (pick === 'gpu') return true;
    mem.set(PICK, pick === 'try1' ? 'try2' : 'try1');
    const pcm = await sample(); await ask(pcm);
    const t = performance.now(), r = await ask(pcm), good = TEST.has.test(r.text || '') && performance.now() - t < SLOW;
    mem.set(PICK, good ? 'gpu' : 'cpu'); if (good) return true;
  } catch (e) { console.warn('speech check on the graphics chip:', e.message); if (navigator.onLine && !/fetch|network|locate|load failed/i.test(e.message)) mem.set(PICK, 'cpu'); else mem.set(PICK, pick); }
  reset(); return false;
}
export function prepare(progress) {
  if (ok) return Promise.resolve();
  if (progress) watch.add(progress);
  return getting ??= (async () => {
    try { if (!(await tryGpu())) { mode = 'cpu'; await ask(null, tell); } ok = true; mem.set(GOT, '1'); }
    finally { getting = null; watch.clear(); }
  })();
}
// Whisper invents video-caption lines on near-silence; treat those as nothing heard.
const GHOST = /視聴|動画|チャンネル|ありがとうございました。?$|字幕|おやすみなさい。$/;
export async function transcribe(pcm) {
  let r; await prepare().catch(() => {}); const t0 = performance.now();
  try { await prepare(); r = await ask(pcm); }
  catch { if (mode === 'gpu') mem.set(PICK, 'try1'); reset(); await prepare(); r = await ask(pcm); } // the phone can drop the graphics chip in the background: test it again, or use the processor
  times.push(performance.now() - t0); const mid = [...times.slice(-9)].sort((a, b) => a - b); mem.set(TOOK, `${(mid[mid.length >> 1] / 1000).toFixed(1)} s, ${mode === 'gpu' ? 'graphics chip' : 'processor'}`);
  const t = (r.text || '').trim(); return GHOST.test(t) && t.length > 8 ? '' : t;
}
