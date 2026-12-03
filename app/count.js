/* بصائر — عدّاد زوار بسيط: عدد الفتحات + زوار فريدين (معرّف عشوائي في المتصفح، مش IP) */
(function () {
  'use strict';
  try {
    if (navigator.onLine === false) return;
    var NS = 'basaer-sonbol';
    var p = (location.pathname.split('/').pop() || 'index').replace(/\.html?$/i, '') || 'index';
    if (p === 'index') p = 'home';
    var q = [];
    function hit(k) { q.push(k); }
    function send() {
      var k = q.shift();
      if (!k) return;
      try {
        fetch('https://abacus.jasoncameron.dev/hit/' + NS + '/' + k, {
          mode: 'no-cors', keepalive: true, cache: 'no-store'
        }).catch(function () {});
      } catch (e) {}
      if (q.length) setTimeout(send, 320);
    }
    function go() {
      var d = new Date();
      var day = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      hit('opens-all');
      hit('opens-' + p);
      hit('day-' + day + '-all');
      var seen = null;
      try { seen = localStorage.getItem('bx_seen'); } catch (e) {}
      if (!seen) {
        try { localStorage.setItem('bx_uid', Date.now().toString(36) + Math.random().toString(36).slice(2, 8)); } catch (e) {}
        hit('uniq-all');
        hit('uniq-' + p);
        hit('uniqday-' + day);
        try { localStorage.setItem('bx_seen', '1'); } catch (e) {}
      }
      send();
    }
    if (window.requestIdleCallback) { requestIdleCallback(go, { timeout: 3500 }); }
    else { setTimeout(go, 1500); }
  } catch (e) {}
})();
