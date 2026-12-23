// Which way the speech check runs: the graphics chip only if it gets a known recording right.
import test from 'node:test';
import assert from 'node:assert/strict';
let store = {}, gpu = 'good', made = [];
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
globalThis.window = { OfflineAudioContext: class { decodeAudioData() { return Promise.resolve({ getChannelData: () => new Float32Array(10) }); } } };
globalThis.fetch = async () => ({ arrayBuffer: async () => new ArrayBuffer(1) });
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true, gpu: { requestAdapter: async () => ({}) } } });
globalThis.Worker = class { terminate() { this.dead = true; } postMessage({ id, pcm, mode }) { made.push(mode); setTimeout(() => { if (this.dead) return;
  if (mode === 'gpu' && gpu === 'throws' && pcm) return this.onmessage({ data: { id, error: 'token_ids must be non-empty' } });
  if (mode === 'gpu' && gpu === 'offline') return this.onmessage({ data: { id, error: 'Failed to fetch' } });
  this.onmessage({ data: pcm ? { id, text: mode === 'gpu' && gpu === 'garbage' ? '!!!!' : 'はい、お願いします' } : { id, ready: true } }); }, 1); } };
const load = async () => import('../io/asr.js?' + Math.random());
const go = async (g, s = {}) => { gpu = g; store = { ...s }; made = []; const a = await load(); await a.prepare(); return [a.how(), store['tc-asr2'], a]; };

test('uses the graphics chip when it hears a known line correctly', async () => { const [h, p] = await go('good'); assert.equal(h, 'gpu'); assert.equal(p, 'gpu'); });
test('falls back for good when it hears nonsense or breaks', async () => { for (const g of ['garbage', 'throws']) { const [h, p, a] = await go(g); assert.equal(h, 'cpu'); assert.equal(p, 'cpu'); assert.equal(await a.transcribe(new Float32Array(3)), 'はい、お願いします'); } });
test('no internet for the new file: use the old one now, try again later', async () => { const [h, p] = await go('offline'); assert.equal(h, 'cpu'); assert.notEqual(p, 'cpu'); });
test('if the app died twice while trying, stop trying', async () => { const [h, p] = await go('good', { 'tc-asr2': 'try2' }); assert.equal(h, 'cpu'); assert.equal(p, 'cpu'); assert.ok(!made.includes('gpu')); });
test('a chip that stops working later is recovered from once', async () => { const [, , a] = await go('good'); gpu = 'throws'; assert.equal(await a.transcribe(new Float32Array(3)), 'はい、お願いします'); assert.equal(store['tc-asr2'], 'cpu'); });
