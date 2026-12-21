// Whisper base (q8) on the phone, in a worker. Loaded once, cached by the browser and the service worker.
let asr = null;
async function ready(id) {
  if (asr) return asr;
  const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1');
  env.allowLocalModels = false;
  asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', {
    dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, device: 'wasm',
    progress_callback: p => { if (p.status === 'progress' && p.file?.endsWith('.onnx')) postMessage({ id, progress: Math.round(p.progress) }); },
  });
  return asr;
}
onmessage = async ({ data: { id, pcm } }) => {
  try {
    const run = await ready(id);
    if (!pcm) return postMessage({ id, ready: true });
    const out = await run(pcm, { language: 'japanese', task: 'transcribe' });
    postMessage({ id, text: (out.text || '').trim() });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
