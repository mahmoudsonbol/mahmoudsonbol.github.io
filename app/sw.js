/* بصائر — service worker موحّد: الصفحات والنصوص والمصحف والقرآن والخطوط + وسائط محفوظة */
const VERSION = 'v1';
const SHELL = 'qasas-shell-' + VERSION;
const MEDIA = 'qasas-media-v1';
const OFFLINE_PAGE = '/app/offline.html';
const SHELL_FILES = [
  '/app/', '/app/index.html', '/app/hub.html', '/app/halaqat.html',
  '/app/mushaf-pages.html', '/app/mushaf.html', '/app/quran.html',
  '/app/podcast.html', '/app/podcast-tafsir.html', '/app/podcast-sira.html',
  '/app/offline.html', '/app/prophets-map.html', '/app/prophets-timeline.html',
  '/app/data.json', '/app/feed-stories.xml', '/app/hub-bg.css',
  '/app/hub.webmanifest', '/app/manifest.webmanifest', '/app/player-manifest.json',
  '/app/player-192.png', '/app/player-512.png', '/app/player-maskable-512.png',
  '/app/icon.svg', '/app/basaer-qr.svg', '/app/offline.js', '/app/tgplay.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map(u =>
      c.add(new Request(u, { cache: 'reload' })).catch(() => {})
    ));
    try { await self.skipWaiting(); } catch (x) {}
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.indexOf('qasas-shell-') === 0 && k !== SHELL).map(k => caches.delete(k)));
    } catch (x) {}
    try { await self.clients.claim(); } catch (x) {}
  })());
});

function isMedia(url) { return /\.(mp3|m4a|ogg|opus|aac|wav)(\?|$)/i.test(url); }

function keyFor(req) {
  try {
    const u = new URL(req.url);
    if (u.origin === location.origin && /\.html?$/.test(u.pathname)) return u.origin + u.pathname;
  } catch (x) {}
  return req;
}

async function netFirst(req, ms, fallback) {
  const c = await caches.open(SHELL);
  const key = keyFor(req);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(t);
    if (res && (res.ok || res.type === 'opaque')) { try { await c.put(key, res.clone()); } catch (x) {} }
    return res;
  } catch (err) {
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) return hit;
    if (fallback) { const f = await c.match(fallback); if (f) return f; }
    throw err;
  }
}

async function mediaFirst(req) {
  try {
    const c = await caches.open(MEDIA);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
  } catch (x) {}
  return fetch(req);
}

async function swr(req, name) {
  const c = await caches.open(name || SHELL);
  const key = keyFor(req);
  let hit = null;
  try { hit = await c.match(key, { ignoreSearch: true }); } catch (x) {}
  const net = fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { try { c.put(key, res.clone()); } catch (x) {} }
    return res;
  }).catch(() => null);
  if (hit) { net; return hit; }
  const res = await net;
  if (res) return res;
  throw new Error('offline');
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let u;
  try { u = new URL(req.url); } catch (x) { return; }

  if (isMedia(req.url)) { e.respondWith(mediaFirst(req)); return; }

  if (req.mode === 'navigate') {
    e.respondWith(netFirst(req, 4000, OFFLINE_PAGE).catch(async () => {
      const f = await caches.match(OFFLINE_PAGE);
      return f || Response.error();
    }));
    return;
  }

  if (u.origin === location.origin) {
    if (/\/halaqat\.html$/.test(u.pathname) || /\/data\.json$/.test(u.pathname)) {
      e.respondWith(netFirst(req, 3000).catch(() => fetch(req)));
      return;
    }
    e.respondWith(swr(req));
    return;
  }

  if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) { e.respondWith(swr(req)); return; }
});

self.addEventListener('message', e => {
  const d = e.data || {};
  const reply = (m) => { try { e.source && e.source.postMessage(m); } catch (x) {} };
  if (d.type === 'CLEAR_MEDIA') {
    e.waitUntil(caches.delete(MEDIA).then(() => reply({ type: 'CLEARED_MEDIA' })));
  } else if (d.type === 'CLEAR_ALL') {
    e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('qasas-') === 0).map(k => caches.delete(k)))).then(() => reply({ type: 'CLEARED_ALL' })));
  } else if (d.type === 'PING') { reply({ type: 'PONG', version: VERSION }); }
});
