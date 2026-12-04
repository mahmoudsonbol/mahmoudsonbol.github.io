'use strict';
/* ---------- helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const el = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const AR = '٠١٢٣٤٥٦٧٨٩';
const numIn = (raw) => {
  const s = String(raw || '').trim().replace(/[٠-٩]/g, d => AR.indexOf(d)).replace(/[,٫]/g, '.');
  if (!s) return null;
  const v = Number(s);
  return isFinite(v) ? v : null;
};
const toast = (m) => {
  if (window.QNative) try { QNative.toast(m); return; } catch (e) {}
  let t = $('#toast'); if (!t) { t = el('div', { id: 'toast' }); document.body.append(t); }
  t.textContent = m; t.classList.add('on'); clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('on'), 2200);
};

/* ---------- settings ---------- */
const S = {
  get(k, d) { try { const v = localStorage.getItem('q.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('q.' + k, JSON.stringify(v)); } catch (e) {} },
};
const settings = {
  unit: S.get('unit', 'm'),
  night: S.get('night', true),
  big: S.get('big', false),
};
const saveSettings = () => { S.set('unit', settings.unit); S.set('night', settings.night); S.set('big', settings.big); applyTheme(); };
function applyTheme() {
  document.body.classList.toggle('night', !!settings.night);
  document.body.classList.toggle('big', !!settings.big);
}

/* ---------- units (all stored in metres / m²) ---------- */
const UNITS = {
  m: { label: 'م', f: 1, d: 2 },
  cm: { label: 'سم', f: 100, d: 0 },
  ft: { label: 'قدم', f: 3.28084, d: 2 },
  in: { label: 'بوصة', f: 39.3701, d: 1 },
};
const fmtLen = (m, u) => {
  u = u || settings.unit; const U = UNITS[u];
  return (m * U.f).toFixed(U.d) + ' ' + U.label;
};
const fmtArea = (m2, u) => {
  u = u || settings.unit;
  if (u === 'cm') return (m2 * 10000).toFixed(0) + ' سم²';
  if (u === 'ft') return (m2 * 10.7639).toFixed(2) + ' قدم²';
  if (u === 'in') return (m2 * 1550).toFixed(0) + ' بوصة²';
  return m2.toFixed(2) + ' م²';
};
/* every length on one line in all units, for secondary line */
const fmtAll = (m) => `${(m * 100).toFixed(0)} سم · ${(m * 3.28084).toFixed(2)} قدم · ${(m * 39.3701).toFixed(1)} بوصة`;
const lenToM = (v, u) => v / UNITS[u || settings.unit].f;

/* ---------- homography (image px plane -> real plane in metres) ---------- */
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}
/* src: 4 points {x,y}, dst: 4 points {x,y}; returns function(p)->{x,y} or null */
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i], { x: X, y: Y } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.push(X);
    A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.push(Y);
  }
  const h = solveLinear(A, b);
  if (!h) return null;
  return (p) => {
    const w = h[6] * p.x + h[7] * p.y + 1;
    return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w };
  };
}
/* Mapper from normalised photo points -> metres on the reference plane.
   cal = { kind:'scale', pts:[p,p], len } or { kind:'rect', pts:[4], w, h }
   aspect = photo width/height; image coords scaled so x in [0,aspect], y in [0,1] */
function makeMapper(cal, aspect) {
  const px = (p) => ({ x: p.x * aspect, y: p.y });
  if (!cal) return null;
  if (cal.kind === 'scale') {
    const d = Math.hypot(px(cal.pts[0]).x - px(cal.pts[1]).x, px(cal.pts[0]).y - px(cal.pts[1]).y);
    if (d < 1e-6 || !(cal.len > 0)) return null;
    const k = cal.len / d;
    return (p) => ({ x: px(p).x * k, y: px(p).y * k });
  }
  if (cal.kind === 'rect') {
    const dst = [{ x: 0, y: 0 }, { x: cal.w, y: 0 }, { x: cal.w, y: cal.h }, { x: 0, y: cal.h }];
    const H = homography(cal.pts.map(px), dst);
    if (!H) return null;
    return (p) => H(px(p));
  }
  return null;
}
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function polyArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a.x * b.y - b.x * a.y; }
  return Math.abs(s) / 2;
}
function polyPerim(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) s += dist2(pts[i], pts[(i + 1) % pts.length]);
  return s;
}

/* ---------- IndexedDB ---------- */
const DB = {
  _db: null,
  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('qeyas', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('projects', { keyPath: 'id' });
        d.createObjectStore('photos', { keyPath: 'id' });
      };
      r.onsuccess = () => { this._db = r.result; res(r.result); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(store, mode, fn) {
    const d = await this.open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const out = fn(t.objectStore(store));
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  },
  put(store, v) { return this.tx(store, 'readwrite', s => s.put(v)); },
  get(store, id) { return this.tx(store, 'readonly', s => s.get(id)); },
  del(store, id) { return this.tx(store, 'readwrite', s => s.delete(id)); },
  all(store) { return this.tx(store, 'readonly', s => s.getAll()); },
};
