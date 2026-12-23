// "Chinese not checked yet": one note per screen, and a way to flag a wrong line. main.js wires in the saved state.
import { toast } from './fx.js';
import { esc } from './icons.js';
import { isDraft, zhOf } from './ja.js';
let get = () => ({}), set = () => {};
export const connect = (g, s) => { get = g; set = s; };
export const flagged = ja => !!get()[ja];
export function toggle(ja) { const f = { ...get() }; if (f[ja]) delete f[ja]; else f[ja] = zhOf(ja) || '?'; set(f); toast(f[ja] ? 'Flagged. The list is in the Daru tab.' : 'Flag removed.'); }
// A note about one line. Nothing if its Chinese has been checked.
export const lineNote = ja => isDraft(ja) ? `<p class="dn">Chinese not checked yet. <button data-flag="${esc(ja)}">${flagged(ja) ? 'Remove flag' : 'Flag this line'}</button></p>` : '';
export function wire(root) { root.querySelectorAll('[data-flag]').forEach(b => b.onclick = e => { e.stopPropagation(); toggle(b.dataset.flag); b.textContent = flagged(b.dataset.flag) ? 'Remove flag' : 'Flag this line'; }); }
