// Scene practice: 1 listen with the text, 2 say your lines from Chinese prompts, 3 no text.
// A scene is ready once step 3 is passed on two different days. Saved in st.sceneSteps[id] = {step, days, last}.
import { REAL } from '../data/real.js';
import { READ } from '../data/readings.js';
export const PASS = 0.8, READY_DAYS = 2;
export const STEP_NAME = ['', 'Listen', 'Say it', 'No text'];
export const STEP_SUB = ['', 'Step 1: listen with the text', 'Step 2: say your lines', 'Step 3: no text'];
export const STEP_MIN = [0, 4, 6, 5];
export const progress = (st, id) => ({ step: 0, days: [], last: '', ...(st.sceneSteps?.[id] || {}) });
export const isReady = (st, id) => progress(st, id).days.length >= READY_DAYS;
export const readyCount = st => REAL.filter(s => isReady(st, s.id)).length;
export const nextStep = (st, id) => Math.min(3, progress(st, id).step + 1);
export const passed = (good, mine) => mine === 0 || good / mine >= PASS;
export const target = ja => ({ ja: READ[ja] || ja, kj: ja });

export function record(st, id, step, ok, day) {
  const p = progress(st, id), n = { ...p, last: day };
  if (ok) { n.step = Math.max(p.step, Math.min(step, 2)); if (step === 3) n.days = [...new Set([...p.days, day])]; }
  return { ...st, sceneSteps: { ...(st.sceneSteps || {}), [id]: n } };
}
// Two scenes are on the go at once, the one you left longest first. When all are ready, keep them fresh.
export function nextScene(st, day) {
  const open = REAL.filter(s => !isReady(st, s.id)).slice(0, 2), pool = open.length ? open : REAL;
  const s = pool.map(x => ({ x, last: progress(st, x.id).last })).filter(o => o.last !== day)
    .sort((a, b) => (open.length ? (b.last !== '') - (a.last !== '') : 0) || a.last.localeCompare(b.last))[0];
  if (!s) return null;
  // The second scene joins once the first has had its first listen.
  const step = nextStep(st, s.x.id);
  return { kind: 'scene', scene: s.x.id, step, title: s.x.title, sub: STEP_SUB[step], min: STEP_MIN[step] };
}
