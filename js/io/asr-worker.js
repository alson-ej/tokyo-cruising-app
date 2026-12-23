// Whisper base on the phone, in a worker. Loaded once, cached by the browser and the service worker.
// 'gpu' runs the listening half on the graphics chip (about 3x faster); 'cpu' works everywhere.
const SETUP = {
  gpu: { device: { encoder_model: 'webgpu', decoder_model_merged: 'wasm' }, dtype: { encoder_model: 'q4', decoder_model_merged: 'q8' } },
  cpu: { device: 'wasm', dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' } },
};
let asr = null;
async function ready(id, mode) {
  if (asr) return asr;
  const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1');
  env.allowLocalModels = false;
  asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', {
    ...SETUP[mode] || SETUP.cpu,
    progress_callback: p => { if (p.status === 'progress' && p.file?.endsWith('.onnx')) postMessage({ id, progress: Math.round(p.progress) }); },
  });
  return asr;
}
onmessage = async ({ data: { id, pcm, mode } }) => {
  try {
    const run = await ready(id, mode);
    if (!pcm) return postMessage({ id, ready: true });
    const out = await run(pcm, { language: 'japanese', task: 'transcribe', max_new_tokens: 64 });
    postMessage({ id, text: (out.text || '').trim() });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
