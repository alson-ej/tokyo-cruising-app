// The mic must open on Safari, which refuses capture unless the audio mode allows recording.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const session = { type: 'auto' };
let err = null, opened = 0, tracks = [];
class Ctx { state = 'running'; resume() { return Promise.resolve(); } close() { return Promise.resolve(); } }
globalThis.window = { AudioContext: Ctx };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
  audioSession: session,
  mediaDevices: { getUserMedia: async () => {
    if (!['auto', 'play-and-record'].includes(session.type)) throw Object.assign(new Error('AudioSession category is not compatible with audio capture.'), { name: 'InvalidStateError' });
    if (err) throw Object.assign(new Error('x'), { name: err });
    opened++; const t = { readyState: 'live', stop() { this.readyState = 'ended'; } }; tracks = [t];
    return { getTracks: () => tracks, getAudioTracks: () => tracks };
  } },
} });
const audio = await import('../io/audio.js'), mic = await import('../io/mic.js');

test('mic opens after sound was unlocked, and a later tap keeps recording mode', async () => {
  await audio.unlock();
  assert.equal(await mic.open(), '');
  await audio.unlock();
  assert.equal(session.type, 'play-and-record');
});
test('a mic the phone switched off is opened again', async () => {
  const n = opened; tracks[0].readyState = 'ended';
  assert.equal(await mic.open(), ''); assert.equal(opened, n + 1);
});
test('closing gives sound its normal mode back', () => { mic.close(); assert.equal(session.type, 'playback'); });
test('the reason for a failure is kept, and trying again can work', async () => {
  for (const [name, why] of [['NotAllowedError', 'blocked'], ['NotFoundError', 'missing'], ['NotReadableError', 'busy']]) { err = name; assert.equal(await mic.open(), why); }
  assert.equal(session.type, 'playback');
  err = null; assert.equal(await mic.open(), ''); mic.close();
});
