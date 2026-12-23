// Whisper base on the phone, in a worker. Loaded once and kept in the browser's cache.
// 'gpu' runs the listening half on the graphics chip; 'cpu' works everywhere.
// Answers are a few seconds long, so the listening half works on 8 seconds instead of 30 (see short.js). That is most of the speed.
import { shorten } from './short.js';
const SETUP = {
  gpu: { device: { encoder_model: 'webgpu', decoder_model_merged: 'wasm' }, dtype: { encoder_model: 'q4', decoder_model_merged: 'q8' } },
  cpu: { device: 'wasm', dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' } },
};
const FRAMES = 800, FULL = 3000, LONGEST = 7.7 * 16000; // 100 frames a second
let asr = null, short = false, edit = true;
const got = {};
// Our own download, so the edited model is used from the very first time and the original is what gets kept.
async function grab(url, store, id) {
  const r = await fetch(url); if (!r.ok) throw new Error('Failed to fetch ' + r.status);
  const all = +r.headers.get('content-length') || 0, parts = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got[url] = [n, Math.max(all, n)];
    const s = Object.values(got).reduce((a, x) => [a[0] + x[0], a[1] + x[1]], [0, 0]); postMessage({ id, progress: Math.min(99, Math.round(s[0] / s[1] * 100)) }); }
  const make = () => new Response(new Blob(parts), { headers: { 'content-length': String(n) } });
  await store.put(url, make()).catch(() => {}); return make(); // a full phone still works, it just downloads again next time
}
async function cut(r) {
  if (!edit) return r;
  const raw = new Uint8Array(await r.arrayBuffer()); let b = raw;
  try { b = shorten(raw); short = true; } catch (e) { console.warn('speech check runs at full length:', e.message); }
  return new Response(b, { headers: { 'content-length': String(b.length) } });
}
async function ready(id, mode) {
  if (asr) return asr;
  const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1');
  env.allowLocalModels = false;
  const store = await globalThis.caches?.open('transformers-cache').catch(() => null);
  if (store) {
    env.useBrowserCache = false; env.useCustomCache = true;
    env.customCache = {
      match: async key => { key = String(key?.url || key); if (!/^https?:/.test(key)) return undefined;
        const model = key.endsWith('.onnx'), r = await store.match(key) || (model ? await grab(key, store, id) : undefined);
        return r && /encoder_model\w*\.onnx$/.test(key) ? cut(r) : r; },
      put: (key, r) => store.put(key, r),
    };
  }
  const make = () => pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', SETUP[mode] || SETUP.cpu);
  try { asr = await make(); }
  catch (e) { if (!short) throw e; edit = short = false; asr = await make(); } // this phone won't take the edited model
  return asr;
}
async function hear(run, pcm, frames) {
  let { input_features: f } = await run.processor(pcm); if (frames < FULL) f = f.slice(null, null, [0, frames]);
  const out = await run.model.generate({ inputs: f, language: 'japanese', task: 'transcribe', max_new_tokens: 48 });
  return run.tokenizer.batch_decode(out, { skip_special_tokens: true })[0].trim();
}
onmessage = async ({ data: { id, pcm, mode } }) => {
  try {
    const run = await ready(id, mode);
    if (!pcm) return postMessage({ id, ready: true });
    const quick = short && pcm.length <= LONGEST; let text = await (quick ? hear(run, pcm, FRAMES).catch(e => { console.warn('short listen failed:', e.message); short = false; return hear(run, pcm, FULL); }) : hear(run, pcm, FULL));
    if (quick && /(.{1,4})\1{4,}/.test(text)) text = await hear(run, pcm, FULL); // stuck repeating itself: listen again the long way
    postMessage({ id, text });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
