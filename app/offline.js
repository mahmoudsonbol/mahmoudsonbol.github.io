/* بصائر — طبقة العمل بدون نت: تسجيل service worker + مؤشر الاتصال + حفظ الحلقات الصوتية */
(function () {
  'use strict';
  var MEDIA = 'qasas-media-v1';
  var META_KEY = 'qasas_saved_v1';
  var GOLD = '#d4af37';

  /* ---------- تسجيل service worker ---------- */
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.getRegistrations().then(function (rs) {
        var legacy = rs.filter(function (r) {
          var s = (r.active && r.active.scriptURL) || (r.waiting && r.waiting.scriptURL) || (r.installing && r.installing.scriptURL) || '';
          return /\/hub-sw\.js$/.test(s);
        });
        Promise.all(legacy.map(function (r) { return r.unregister(); })).then(function () {
          return navigator.serviceWorker.register('/app/sw.js', { scope: '/app/', updateViaCache: 'none' });
        }).then(function (reg) {
          try { reg.update(); } catch (e) {}
          setInterval(function () { try { reg.update(); } catch (e) {} }, 300000);
        }).catch(function () {});
      }).catch(function () {});
    } catch (e) {}
  }

  /* ---------- أدوات ---------- */
  function meta() {
    try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function setMeta(o) { try { localStorage.setItem(META_KEY, JSON.stringify(o)); } catch (e) {} }
  function fmt(mb) {
    if (mb >= 1024) return (mb / 1024).toFixed(2) + ' جيجا';
    if (mb >= 1) return mb.toFixed(0) + ' ميجا';
    return (mb * 1024).toFixed(0) + ' كيلو';
  }
  function est() {
    if (navigator.storage && navigator.storage.estimate) {
      return navigator.storage.estimate().then(function (e) { return { usage: (e.usage || 0) / 1048576, quota: (e.quota || 0) / 1048576 }; });
    }
    return Promise.resolve({ usage: 0, quota: 0 });
  }

  /* ---------- ستايل ---------- */
  var css = ''
    + '#qoffchip{position:fixed;top:8px;left:8px;z-index:2147483000;display:flex;align-items:center;gap:6px;'
    + 'font:700 11px/1.2 system-ui,"Segoe UI",Tahoma,sans-serif;padding:5px 9px;border-radius:999px;'
    + 'background:rgba(10,10,10,.82);border:1px solid ' + GOLD + '55;color:' + GOLD + ';cursor:pointer;'
    + 'direction:rtl;opacity:.75;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}'
    + '#qoffchip.on{opacity:.5}#qoffchip.off{opacity:1;border-color:' + GOLD + ';box-shadow:0 0 0 1px ' + GOLD + '33}'
    + '#qoffchip .dot{width:7px;height:7px;border-radius:50%;background:' + GOLD + '}'
    + '#qoffchip.off .dot{background:#e0574a}'
    + '.qsv{display:inline-flex;align-items:center;gap:6px;margin:8px 6px 0 0;padding:7px 12px;border-radius:10px;'
    + 'background:transparent;border:1px solid ' + GOLD + '66;color:' + GOLD + ';font:700 12px/1 system-ui,Tahoma,sans-serif;cursor:pointer}'
    + '.qsv:hover{background:' + GOLD + '14}.qsv[data-on="1"]{background:' + GOLD + '22;border-color:' + GOLD + '}'
    + '.qsv[disabled]{opacity:.6;cursor:default}'
    + '#qofftoast{position:fixed;bottom:76px;left:50%;transform:translateX(-50%);z-index:2147483000;'
    + 'background:#151515;border:1px solid ' + GOLD + '66;color:#f3e6c4;padding:10px 14px;border-radius:12px;'
    + 'font:600 12px/1.5 system-ui,Tahoma,sans-serif;max-width:88vw;text-align:center;box-shadow:0 8px 24px #000a}';
  function injectCss() {
    if (document.getElementById('qoffcss')) return;
    var s = document.createElement('style'); s.id = 'qoffcss'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---------- مؤشر الاتصال ---------- */
  function chip() {
    if (document.getElementById('qoffchip')) return document.getElementById('qoffchip');
    var d = document.createElement('div');
    d.id = 'qoffchip'; d.setAttribute('role', 'status'); d.setAttribute('aria-live', 'polite');
    d.innerHTML = '<span class="dot"></span><span class="tx">متصل</span>';
    d.addEventListener('click', function () { location.href = '/app/offline.html'; });
    (document.body || document.documentElement).appendChild(d);
    return d;
  }
  function paint() {
    var d = chip();
    var off = !navigator.onLine;
    d.className = off ? 'off' : 'on';
    d.querySelector('.tx').textContent = off ? 'أوفلاين' : 'متصل';
    d.title = off ? 'مفيش نت — المحتوى المحفوظ شغال' : 'متصل بالإنترنت — اضغط لصفحة الحفظ';
  }
  function toast(msg, ms) {
    injectCss();
    var t = document.getElementById('qofftoast');
    if (!t) { t = document.createElement('div'); t.id = 'qofftoast'; document.body.appendChild(t); }
    t.textContent = msg; t.style.display = 'block';
    clearTimeout(t._h); t._h = setTimeout(function () { t.style.display = 'none'; }, ms || 3500);
  }

  /* ---------- الحفظ ---------- */
  function isSaved(url) { return !!meta()[url]; }
  function save(url, title, sub) {
    var before = 0;
    return est().then(function (e) { before = e.usage; return fetch(url, { mode: 'no-cors', credentials: 'omit' }); })
      .then(function (res) { return caches.open(MEDIA).then(function (c) { return c.put(url, res); }); })
      .then(function () { return est(); })
      .then(function (e) {
        var m = meta();
        m[url] = { t: title || '', s: sub || '', ts: Date.now(), sz: Math.max(0, e.usage - before) };
        setMeta(m);
        return { ok: true, mb: Math.max(0, e.usage - before) };
      });
  }
  function remove(url) {
    return caches.open(MEDIA).then(function (c) { return c.delete(url); }).then(function () {
      var m = meta(); delete m[url]; setMeta(m); return { ok: true };
    }).catch(function () { return { ok: false }; });
  }
  function list() {
    var m = meta(), out = [];
    for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k)) out.push({ url: k, t: m[k].t, s: m[k].s, ts: m[k].ts, sz: m[k].sz || 0 });
    out.sort(function (a, b) { return b.ts - a.ts; });
    return out;
  }
  function clearMedia() {
    return caches.delete(MEDIA).then(function () { setMeta({}); return { ok: true }; }).catch(function () { return { ok: false }; });
  }

  /* ---------- أزرار الحفظ ---------- */
  function mark(btn, on) {
    btn.setAttribute('data-on', on ? '1' : '0');
    var lbl = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', lbl);
    btn.textContent = on ? '✓ محفوظ بدون نت' : lbl;
    btn.title = on ? 'محفوظ — اضغط للمسح' : 'حفظ الحلقة على الجهاز للاستماع بدون نت';
  }
  function sync(scope) {
    (scope || document).querySelectorAll('[data-save]').forEach(function (b) { mark(b, isSaved(b.getAttribute('data-save'))); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-save]') : null;
    if (b) {
      e.preventDefault();
      var url = b.getAttribute('data-save');
      if (isSaved(url)) {
        b.disabled = true; b.textContent = 'جاري المسح…';
        remove(url).then(function () { b.disabled = false; sync(); toast('اتمسحت من الجهاز'); });
        return;
      }
      b.disabled = true; var lbl = b.getAttribute('data-label') || b.textContent;
      b.textContent = 'جاري الحفظ…';
      save(url, b.getAttribute('data-title') || '', b.getAttribute('data-sub') || '').then(function (r) {
        b.disabled = false; sync();
        toast(r.ok ? ('تم الحفظ على الجهاز (' + fmt(r.mb) + ') — يشتغل بدون نت') : 'مقدرناش نحفظ، جرّب تاني');
      }).catch(function () { b.disabled = false; b.textContent = lbl; toast('مقدرناش نحفظ — اتأكد من النت وجرّب تاني'); });
      return;
    }
    var all = e.target.closest ? e.target.closest('[data-saveall]') : null;
    if (all) { e.preventDefault(); saveAll(all); }
  }, true);

  function saveAll(btn) {
    var btns = [].slice.call(document.querySelectorAll('[data-save]')).filter(function (b) { return !isSaved(b.getAttribute('data-save')); });
    if (!btns.length) { toast('كله محفوظ بالفعل'); return; }
    var avg = parseFloat(btn.getAttribute('data-avg') || '4') || 4;
    if (!confirm('هيتم حفظ ' + btns.length + ' حلقة على الجهاز (تقديريًا ' + Math.round(btns.length * avg) + ' ميجا). تحب نكمل؟')) return;
    btn.disabled = true;
    var done = 0, total = btns.length;
    function next() {
      if (done >= total) { btn.disabled = false; btn.textContent = '✓ اتحفظ كله'; sync(); toast('اتحفظ ' + total + ' حلقة — تشتغل بدون نت'); return; }
      var b = btns[done];
      btn.textContent = 'بحفظ… ' + (done + 1) + '/' + total;
      save(b.getAttribute('data-save'), b.getAttribute('data-title') || '', '').then(function () { done++; next(); })
        .catch(function () { done++; next(); });
    }
    next();
  }

  /* ---------- الإقلاع ---------- */
  function boot() {
    injectCss(); paint(); sync(document);
    window.addEventListener('online', function () { paint(); toast('رجعت أونلاين ✓'); });
    window.addEventListener('offline', function () { paint(); toast('أنت أوفلاين — المحفوظ شغال عادي'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.qoff = {
    save: save, remove: remove, list: list, isSaved: isSaved, sync: sync,
    usage: est, clearMedia: clearMedia, fmt: fmt, toast: toast, paint: paint
  };
})();
