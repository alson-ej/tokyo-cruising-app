// Icons and small HTML helpers.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const I = {
  play: svg('<path d="M7 4.500v15a1.500 1.500 0 0 0 2.300 1.300l11.500-7.500a1.500 1.500 0 0 0 0-2.600L9.300 3.200A1.500 1.500 0 0 0 7 4.500z"/>'),
  pause: svg('<rect x="5" y="4" width="5" height="16" rx="2"/><rect x="14" y="4" width="5" height="16" rx="2"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.600" stroke-linecap="round"/>'),
  home: svg('<path d="M10.600 2.700a2 2 0 0 1 2.800 0l7.600 7.200V19a2.500 2.500 0 0 1-2.500 2.500H15V15a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v6.500H5.500A2.500 2.500 0 0 1 3 19V9.900z"/>'),
  map: svg('<path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4.500a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200z" fill-rule="evenodd"/>'),
  chat: svg('<path d="M6 3h12a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-6l-5 4.500V17H6a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z"/>'),
  sound: svg('<path d="M4 9.500A1.500 1.500 0 0 1 5.500 8H8l4.400-3.700A1 1 0 0 1 14 5v14a1 1 0 0 1-1.600.8L8 16H5.500A1.500 1.500 0 0 1 4 14.500z"/><path d="M17 8.500a5 5 0 0 1 0 7M19.500 6a8.500 8.500 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>'),
};
I.mic = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4zm-7 9h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h3v2H8v-2h3v-3.1A7 7 0 0 1 5 11z"/></svg>';
I.daru = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c4.4 0 8 3.2 8 7.6 0 2.4-1 4.2-2.4 5.4l.9 4.6a.8.8 0 0 1-1.2.8L13.6 18H12c-4.4 0-8-3.4-8-8.4S7.6 2 12 2zm-3 8a1.3 1.3 0 1 0 0 2.6A1.3 1.3 0 0 0 9 10zm6 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/></svg>';
I.scenes = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/></svg>';
I.go = '<svg class="go2" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
I.dunno = svg('<path d="M8.5 9a3.6 3.6 0 1 1 5.3 3.1c-1.2.7-1.8 1.3-1.8 2.600" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="19" r="1.9"/>');
I.keys = svg('<path d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm1 3v2h2V8zm4 0v2h2V8zm4 0v2h2V8zm4 0v2h2V8zM5 11.5v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2zM7 15v2h10v-2z" fill-rule="evenodd"/>');
I.card = svg('<path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 5v2h10V8zm0 5v2h6v-2z" fill-rule="evenodd"/>');
export const $ = (s, r = document) => r.querySelector(s);
