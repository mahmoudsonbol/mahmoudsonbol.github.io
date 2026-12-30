/* بصائر — service worker موحّد: الصفحات والنصوص والمصحف والقرآن والخطوط + وسائط محفوظة */
const VERSION = 'v323';
const SHELL = 'qasas-shell-' + VERSION;
const MEDIA = 'qasas-media-v1';
const VIDEO = 'qasas-video-v1';
const OFFLINE_PAGE = '/app/offline.html';
const SHELL_FILES = [
  '/app/', '/app/index.html', '/app/hub.html', '/app/halaqat.html',
  '/app/mushaf-pages.html', '/app/mushaf.html', '/app/quran.html',
  '/app/podcast.html', '/app/podcast-tafsir.html', '/app/podcast-sira.html',
  '/app/offline.html', '/app/prophets-map.html', '/app/prophets-timeline.html',
  '/app/kids-videos.html', '/app/kids-plan.html', '/app/hifz.html', '/app/review.html',
  '/app/data.json', '/app/feed-stories.xml', '/app/hub-bg.css',
  '/app/hub.webmanifest', '/app/manifest.webmanifest', '/app/player-manifest.json',
  '/app/player-192.png', '/app/player-512.png', '/app/player-maskable-512.png',
  '/app/talween.html', '/app/vendor/pdf.min.js', '/app/vendor/pdf.worker.min.js',
  '/app/talween/covers/b-0cb9fc09.jpg', '/app/talween/covers/b-d2ee2975.jpg', '/app/talween/covers/b-87f726d6.jpg', '/app/talween/covers/b-7ed183e7.jpg', '/app/talween/covers/b-c8ff24bb.jpg', '/app/talween/covers/b-3bb65848.jpg', '/app/talween/covers/b-98d8bb17.jpg', '/app/talween/covers/b-88350b0d.jpg', '/app/talween/covers/b-c4ec9a54.jpg', '/app/talween/covers/b-56d79ae5.jpg', '/app/talween/covers/b-b5a81907.jpg', '/app/talween/covers/b-5fca623f.jpg', '/app/talween/covers/b-bb2feaf0.jpg', '/app/talween/covers/b-c080a303.jpg', '/app/talween/covers/b-fdd86d09.jpg', '/app/talween/covers/b-5e6dc390.jpg', '/app/talween/covers/b-68b1521c.jpg', '/app/talween/covers/b-39248f56.jpg', '/app/talween/covers/b-f415a0a1.jpg', '/app/talween/covers/b-d4eaf3d5.jpg', '/app/talween/covers/b-551aa568.jpg', '/app/talween/covers/b-15911c6f.jpg', '/app/talween/covers/b-22e92f55.jpg',
  '/app/icon.svg', '/app/icon-192.png', '/app/icon-512.png', '/app/icon-maskable-512.png', '/app/apple-touch-icon.png', '/app/basaer-qr.svg', '/app/offline.js', '/app/tgplay.js',
  '/app/stats.html', '/app/count.js'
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
function isVideo(url) { return /\.(mp4|webm|m4v|mov)(\?|$)/i.test(url); }

/* فيديو محفوظ: يتقدّم من الكاش، وندعم Range عشان المشاهدة والتقديم يشتغلوا أوفلاين */
async function videoFirst(req) {
  let hit = null;
  try {
    const c = await caches.open(VIDEO);
    hit = await c.match(req, { ignoreSearch: true });
  } catch (x) {}
  if (!hit) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return hit;
  try {
    const buf = await hit.arrayBuffer();
    const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
    let start = m[1] ? parseInt(m[1], 10) : 0;
    let end = m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
    if (!(start >= 0)) start = 0;
    if (!(end >= start) || end > buf.byteLength - 1) end = buf.byteLength - 1;
    const chunk = buf.slice(start, end + 1);
    return new Response(chunk, { status: 206, statusText: 'Partial Content', headers: {
      'Content-Type': hit.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(chunk.byteLength)
    }});
  } catch (x) { return hit; }
}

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

  if (isVideo(req.url)) { e.respondWith(videoFirst(req).catch(() => fetch(req))); return; }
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
  if (d.type === 'CLEAR_VIDEO') {
    e.waitUntil(caches.delete(VIDEO).then(() => reply({ type: 'CLEARED_VIDEO' })));
  } else if (d.type === 'CLEAR_MEDIA') {
    e.waitUntil(caches.delete(MEDIA).then(() => reply({ type: 'CLEARED_MEDIA' })));
  } else if (d.type === 'CLEAR_ALL') {
    e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('qasas-') === 0).map(k => caches.delete(k)))).then(() => reply({ type: 'CLEARED_ALL' })));
  } else if (d.type === 'PING') { reply({ type: 'PONG', version: VERSION }); }
});
