// Light or dark, and how one screen turns into the next.
const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)');
export const LOOKS = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']];
let want = 'auto';
function paint() {
  const dark = want === 'auto' ? night.matches : want === 'dark'; root.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#0E1A13' : '#DFE8CE';
}
night.addEventListener?.('change', paint);
// auto follows the phone. index.html reads the copy in localStorage, so the first paint is already right.
export function setLook(l) { want = l === 'light' || l === 'dark' ? l : 'auto'; try { localStorage.setItem('tc-look', want); } catch { /* private mode */ } paint(); }

// Which picture was tapped: it grows into the stage.
let from = null, turn = 0;
document.addEventListener('click', e => { const g = e.target.closest?.('[data-grow]'); from = g ? { img: g.querySelector('.bg'), t: Date.now() } : null; }, true);
const name = (e, n) => { if (e) e.style.viewTransitionName = n; }, spot = i => i?.getAttribute('src').match(/place\/([a-z]+)-/)?.[1];
// draw changes the page. kind: open (into a part), back (out of it), tab, look. Resolves once draw has run.
export function move(draw, kind = 'tab', dir = 1) {
  if (!document.startViewTransition || document.hidden) { draw(); return Promise.resolve(); }
  const old = kind === 'open' ? (from && Date.now() - from.t < 1500 && from.img?.isConnected ? from.img : null) : kind === 'back' ? document.querySelector('#main .stg > .bg') : null, me = ++turn; let now = null;
  name(old, 'place'); root.dataset.move = kind; root.style.setProperty('--dir', dir);
  const page = document.querySelector('#main'), top = page.getBoundingClientRect().top;
  const t = document.startViewTransition(() => {
    name(old, ''); draw(); root.style.setProperty('--shift', `${top - page.getBoundingClientRect().top}px`); /* the old page fades where it was, even if the new one starts scrolled */ if (!old) return;
    now = kind === 'open' ? document.querySelector('#main .stg > .bg') : [...document.querySelectorAll('#main [data-grow] .bg')].find(i => spot(i) === spot(old)); name(now, 'place');
  });
  t.ready.catch(() => {}); t.finished.catch(() => {}).then(() => { name(now, ''); if (me === turn) delete root.dataset.move; });
  return t.updateCallbackDone;
}
