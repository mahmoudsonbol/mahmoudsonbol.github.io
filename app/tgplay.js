/* بصائر — تشغيل حلقات تيليجرام جوه التطبيق (لود عند الطلب) */
(function () {
  'use strict';
  var RE = /^https?:\/\/t\.me\/([A-Za-z0-9_]+)\/(\d+)/;
  var BTN = 'qplaybtn', BOX = 'qplayer';
  var GOLD = 'var(--gold,#d4af37)';

  var css = ''
    + '.' + BTN + '{display:inline-flex;align-items:center;gap:6px;margin:6px 6px 0 0;padding:7px 12px;border-radius:10px;'
    + 'background:transparent;border:1px solid ' + GOLD + '88;color:' + GOLD + ';'
    + 'font:700 12px/1 system-ui,Tahoma,sans-serif;cursor:pointer;font-family:inherit}'
    + '.' + BTN + ':active{transform:scale(.98)}'
    + '.' + BOX + '{margin:10px 0 4px;border:1px solid ' + GOLD + '55;border-radius:14px;overflow:hidden;background:#0f0f0f}'
    + '.' + BOX + ' .qb{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;'
    + 'background:#151515;border-bottom:1px solid ' + GOLD + '33;color:' + GOLD + ';font:700 11px/1.2 system-ui,Tahoma,sans-serif}'
    + '.' + BOX + ' .qb button{background:transparent;border:1px solid ' + GOLD + '66;color:' + GOLD + ';'
    + 'border-radius:8px;padding:5px 9px;font:700 11px/1 system-ui,Tahoma,sans-serif;cursor:pointer;font-family:inherit}'
    + '.' + BOX + ' .qh{background:#fff;min-height:120px}'
    + '.' + BOX + ' iframe{border:0;display:block;width:100%}'
    + '.' + BOX + ' .qld{padding:16px;text-align:center;color:#8a7a4d;font:600 12px/1.6 system-ui,Tahoma,sans-serif}';

  function addCss() {
    if (document.getElementById('qplaycss')) return;
    var s = document.createElement('style'); s.id = 'qplaycss'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  function rowOf(a) {
    var el = a.parentElement, hops = 0;
    while (el && hops < 5) {
      if (el.classList && (el.classList.contains('part') || el.classList.contains('row') || el.classList.contains('ep'))) return el;
      el = el.parentElement; hops++;
    }
    return a.closest ? a.closest('li,article,div') : a.parentElement;
  }

  function closeOthers(except) {
    document.querySelectorAll('.' + BOX).forEach(function (b) {
      if (b !== except) {
        var btn = b._btn;
        if (b.parentNode) b.parentNode.removeChild(b);
        if (btn) { btn.textContent = '▶ شغّل هنا'; btn.setAttribute('data-open', '0'); }
      }
    });
  }

  function play(row, ch, id, btn) {
    if (btn.getAttribute('data-open') === '1') {
      var old = row.querySelector('.' + BOX);
      if (old) old.parentNode.removeChild(old);
      btn.textContent = '▶ شغّل هنا'; btn.setAttribute('data-open', '0');
      return;
    }
    closeOthers(null);
    var box = document.createElement('div'); box.className = BOX;
    var bar = document.createElement('div'); bar.className = 'qb';
    bar.innerHTML = '<span>الحلقة شغالة جوه التطبيق</span>';
    var x = document.createElement('button'); x.type = 'button'; x.textContent = 'إغلاق';
    x.onclick = function () { if (box.parentNode) box.parentNode.removeChild(box); btn.textContent = '▶ شغّل هنا'; btn.setAttribute('data-open', '0'); };
    bar.appendChild(x);
    var host = document.createElement('div'); host.className = 'qh';
    host.innerHTML = '<div class="qld">بيحمّل الحلقة…</div>';
    box.appendChild(bar); box.appendChild(host);
    row.parentNode.insertBefore(box, row.nextSibling);
    box._btn = btn;
    btn.textContent = '✕ إغلاق المشغّل'; btn.setAttribute('data-open', '1');
    try { box.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { box.scrollIntoView(); }

    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.setAttribute('data-telegram-post', ch + '/' + id);
    s.setAttribute('data-width', '100%');
    host.innerHTML = '';
    host.appendChild(s);

    setTimeout(function () {
      if (!host.querySelector('iframe')) {
        host.innerHTML = '<iframe src="https://t.me/' + ch + '/' + id + '?embed=1&discussion=0&single=1" style="height:620px" allowfullscreen></iframe>';
      }
    }, 3500);
  }

  function decorate() {
    addCss();
    var links = document.querySelectorAll('a[href*="t.me/"]');
    var n = 0;
    links.forEach(function (a) {
      var m = RE.exec(a.getAttribute('href') || '');
      if (!m) return;
      // لينكات الفهارس مش حلقات — مفيش زرار تشغيل عليها
      if (a.closest && a.closest('#idxcard,.idx')) return;
      var row = rowOf(a);
      if (!row || row.querySelector('.' + BTN)) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = BTN; b.textContent = '▶ شغّل هنا';
      b.setAttribute('aria-label', 'تشغيل الحلقة جوه التطبيق');
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); play(row, m[1], m[2], b); });
      row.appendChild(b);
      n++;
    });
    if (n) { try { console.log('[tgplay] buttons:', n); } catch (e) {} }
  }

  var t = null;
  function schedule() { clearTimeout(t); t = setTimeout(decorate, 250); }

  function boot() {
    decorate();
    try {
      new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (muts[i].addedNodes && muts[i].addedNodes.length) { schedule(); return; }
        }
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.qtgplay = { decorate: decorate };
})();
