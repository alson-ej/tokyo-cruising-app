// Progress lives on this phone: IndexedDB, with localStorage as a fallback.
const NAME = 'tc3', STORE = 'kv', KEY = 'state';
let dbp = null;
const open = () => dbp ??= new Promise((ok, no) => {
  if (!globalThis.indexedDB) return no(new Error('no idb'));
  const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const tx = async (mode, f) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction(STORE, mode), q = f(t.objectStore(STORE)); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); }); };
export async function load() {
  try { const v = await tx('readonly', s => s.get(KEY)); if (v) return v; } catch { /* fall back */ }
  try { return JSON.parse(localStorage.getItem('tc3-state') || 'null'); } catch { return null; }
}
let pending = null;
export function save(state) {
  const copy = JSON.parse(JSON.stringify(state));
  try { localStorage.setItem('tc3-state', JSON.stringify(copy)); } catch { /* full */ }
  pending = tx('readwrite', s => s.put(copy, KEY)).catch(() => {});
  return pending;
}
export const flushed = () => pending;
