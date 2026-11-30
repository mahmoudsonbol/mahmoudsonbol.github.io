const C = 'halaqat-player-v4';
const FILES = ['./player.html', './player-manifest.json', './player-icon.svg', './player-192.png', './player-512.png', './player-maskable-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(C).then(function (c) { return Promise.all(FILES.map(function (f) { return c.add(f).catch(function () {}); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  var name = u.pathname.split('/').pop();
  if (['player.html', 'player-manifest.json', 'player-icon.svg', 'player-192.png', 'player-512.png', 'player-maskable-512.png'].indexOf(name) < 0) return;
  e.respondWith(
    fetch(e.request).then(function (r) {
      var copy = r.clone();
      caches.open(C).then(function (c) { c.put('./' + name, copy); });
      return r;
    }).catch(function () { return caches.match('./' + name); })
  );
});

function scanTotal(txt){
  var i=txt.indexOf('const D='); if(i<0) return null; i+=8; var d=0,s=false,q='',esc=false,j;
  for(j=i;j<txt.length;j++){ var c=txt.charAt(j);
    if(s){ if(esc) esc=false; else if(c==='\\') esc=true; else if(c===q) s=false; continue; }
    if(c==='"'||c==="'"){ s=true; q=c; } else if(c==='{') d++; else if(c==='}'){ d--; if(d===0){ j++; break; } } }
  var D; try{ D=JSON.parse(txt.slice(i,j)); }catch(e){ return null; }
  var n=0; ['fatiha','tafsir','imran','nisa','maida','anam'].forEach(function(k){ n+=(D[k]||[]).length; });
  (D.prophets||[]).forEach(function(p){ (p.episodes||[]).forEach(function(e){ n+=(e.parts||[]).length; }); });
  (D.kids||[]).forEach(function(k){ n+=(k.parts||[]).length; });
  return n;
}
self.addEventListener('periodicsync', function (e) {
  if (e.tag !== 'new-eps') return;
  e.waitUntil(fetch('./halaqat.html?_=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
    var n = scanTotal(t); if (n === null) return;
    return caches.open('halaqat-seen').then(function (c) {
      return c.match('seen-total').then(function (m) { return m ? m.text() : null; }).then(function (old) {
        var o = old === null ? null : parseInt(old, 10);
        return c.put('seen-total', new Response(String(n))).then(function () {
          if (o !== null && n > o) return self.registration.showNotification('حلقات جديدة', { body: 'اتضاف ' + (n - o) + ' على الموقع', icon: 'player-192.png', tag: 'new-eps', data: { u: 'halaqat.html' } });
        });
      });
    });
  }).catch(function () {}));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(clients.openWindow('./halaqat.html'));
});
