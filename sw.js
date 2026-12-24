// Offline: app files are cached on install; sounds, art and the speech model are cached the first time they load.
const V = 'tc3-v16', MEDIA = 'tc-media1', SHELL = ['./', 'index.html', 'css/app.css', 'css/look.css', 'manifest.webmanifest', 'icon.png', 'fonts/ipaexm.woff2', 'fonts/notoserifsc.woff2', 'fonts/sourceserif4.woff2', 'fonts/dela.woff2', 'fonts/mplus-500.woff2', 'fonts/mplus-700.woff2', 'fonts/mplus-800.woff2', 'fonts/mplus-900.woff2',
  'js/main.js', 'js/io/db.js', 'js/io/audio.js', 'js/io/mic.js', 'js/io/asr.js', 'js/io/asr-worker.js', 'js/io/short.js', 'js/io/voice.js',
  'js/core/dates.js', 'js/core/check.js', 'js/core/srs.js', 'js/core/queue.js', 'js/core/plan.js', 'js/core/backup.js', 'js/core/ask.js', 'js/data/surprise.js', 'js/core/state.js', 'js/core/course.js', 'js/core/kana.js', 'js/core/forms.js',
  'js/data/lessons.js', 'js/data/trip.js', 'js/data/scenes.js', 'js/data/vox.js', 'js/data/zh.js', 'js/data/real.js', 'js/data/clips.js', 'js/data/comics.js',
  'js/ui/part.js', 'js/ui/speak.js', 'js/ui/scene.js', 'js/ui/phrase.js', 'js/ui/fx.js', 'js/ui/icons.js', 'js/ui/cast.js', 'js/ui/comic.js', 'js/ui/figure.js', 'js/ui/places.js', 'js/ui/look.js', 'js/ui/wave.js', 'js/core/manga.js', 'js/ui/tokyomap.js',
  'js/core/scenes.js', 'js/core/furi.js', 'js/data/kana.js', 'js/data/readings.js', 'js/ui/ja.js', 'js/ui/flags.js', 'js/ui/linemap.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tc3-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const model = /huggingface\.co|hf\.co|cdn\.jsdelivr\.net/.test(u.host);
  if (u.origin !== location.origin && !model) return;
  // App code: network first, always revalidated, so an update never mixes old and new files; everything else: cache first.
  const code = u.origin === location.origin && /\.(js|html|css|webmanifest)$|\/$/.test(u.pathname);
  e.respondWith(caches.open(V).then(async c => {
    if (code) { try { const r = await fetch(e.request.url, { cache: 'no-cache' }); if (r.ok) c.put(e.request, r.clone()); return r; } catch { return (await c.match(e.request)) || Response.error(); } }
    // Phrasebook audio lives in its own cache so it survives app updates (see js/ui/phrase.js).
    const hit = (await c.match(e.request)) || (await (await caches.open('tc-audio')).match(e.request)); if (hit) return hit;
    // Sounds and art also outlive an update, so they never load twice. Rename MEDIA if the content of a file changes.
    const own = u.origin === location.origin && u.pathname.includes('/assets/'), m = own ? await caches.open(MEDIA) : c, kept = own && await m.match(e.request); if (kept) return kept;
    const r = await fetch(e.request), kept2 = /huggingface\.co|hf\.co/.test(u.host); /* the speech check keeps its own copy of the model */ if (!kept2 && r.ok && (r.type === 'basic' || r.type === 'cors')) m.put(e.request, r.clone()); return r;
  }));
});
