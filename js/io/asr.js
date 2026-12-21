// Talk to the Whisper worker.
let w = null, n = 0, ok = false; const wait = new Map();
const worker = () => {
  if (w) return w;
  w = new Worker(new URL('./asr-worker.js', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }) => { const h = wait.get(data.id); if (!h) return; if (data.progress != null) return h.progress?.(data.progress); wait.delete(data.id); data.error ? h.no(new Error(data.error)) : h.ok(data); };
  w.onerror = e => { for (const h of wait.values()) h.no(new Error(e.message || 'worker failed')); wait.clear(); w = null; };
  return w;
};
const ask = (pcm, progress) => new Promise((resolve, no) => { const id = ++n; wait.set(id, { ok: resolve, no, progress }); worker().postMessage({ id, pcm }, pcm ? [pcm.buffer] : []); });
export const isReady = () => ok;
export async function prepare(progress) { await ask(null, progress); ok = true; }
export async function transcribe(pcm) { const r = await ask(pcm); ok = true; return r.text || ''; }
