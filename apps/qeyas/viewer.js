'use strict';
/* Photo viewer with pan, pinch zoom, tap-to-add and drag-to-move points.
   Points are stored normalised (0..1) in photo space. */
class Viewer {
  constructor(host, img) {
    this.host = host; this.img = img;
    this.aspect = img.width / img.height;
    this.cv = el('canvas'); host.append(this.cv);
    this.ctx = this.cv.getContext('2d');
    this.v = { s: 1, tx: 0, ty: 0 };
    this.layers = [];           // [{pts, color, close, label, handles}]
    this.maxPts = 0;            // how many points the active layer accepts
    this.active = null;         // active layer (editable)
    this.onChange = () => {};
    this.ptrs = new Map(); this.drag = null; this.moved = 0;
    this._bind();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
  }
  resize() {
    const r = this.host.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    this.cv.width = this.W * this.dpr; this.cv.height = this.H * this.dpr;
    this.fit(); this.draw();
  }
  fit() {
    const s = Math.min(this.W / this.aspect, this.H);
    this.base = s; this.iw = s * this.aspect; this.ih = s;
    this.v = { s: 1, tx: (this.W - this.iw) / 2, ty: (this.H - this.ih) / 2 };
  }
  toScreen(p) { return { x: this.v.tx + p.x * this.iw * this.v.s, y: this.v.ty + p.y * this.ih * this.v.s }; }
  toNorm(x, y) { return { x: (x - this.v.tx) / (this.iw * this.v.s), y: (y - this.v.ty) / (this.ih * this.v.s) }; }
  clamp() {
    const w = this.iw * this.v.s, h = this.ih * this.v.s;
    this.v.tx = w <= this.W ? (this.W - w) / 2 : Math.min(40, Math.max(this.W - w - 40, this.v.tx));
    this.v.ty = h <= this.H ? (this.H - h) / 2 : Math.min(40, Math.max(this.H - h - 40, this.v.ty));
  }
  _pos(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  _bind() {
    const c = this.cv;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId);
      this.ptrs.set(e.pointerId, this._pos(e));
      this.moved = 0;
      if (this.ptrs.size === 1) {
        const p = this._pos(e); const hit = this._hit(p.x, p.y);
        this.drag = hit ? { kind: 'pt', layer: hit.layer, i: hit.i } : { kind: 'pan', x: p.x, y: p.y };
      } else if (this.ptrs.size === 2) {
        const [a, b] = [...this.ptrs.values()];
        this.drag = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), s: this.v.s, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      }
    });
    c.addEventListener('pointermove', e => {
      if (!this.ptrs.has(e.pointerId)) return;
      const p = this._pos(e); const prev = this.ptrs.get(e.pointerId);
      this.moved += Math.hypot(p.x - prev.x, p.y - prev.y);
      this.ptrs.set(e.pointerId, p);
      const d = this.drag; if (!d) return;
      if (d.kind === 'pt') {
        const n = this.toNorm(p.x, p.y - 56);   // point sits above the finger so it stays visible
        d.layer.pts[d.i] = { x: Math.min(1, Math.max(0, n.x)), y: Math.min(1, Math.max(0, n.y)) };
        this.loupe = p; this.draw(); this.onChange(d.layer);
      } else if (d.kind === 'pan') {
        this.v.tx += p.x - d.x; this.v.ty += p.y - d.y; d.x = p.x; d.y = p.y; this.clamp(); this.draw();
      } else if (d.kind === 'pinch' && this.ptrs.size >= 2) {
        const [a, b] = [...this.ptrs.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const ns = Math.min(8, Math.max(1, d.s * dist / d.d));
        const before = this.toNorm(d.mid.x, d.mid.y);
        this.v.s = ns;
        this.v.tx = d.mid.x - before.x * this.iw * ns; this.v.ty = d.mid.y - before.y * this.ih * ns;
        this.clamp(); this.draw();
      }
    });
    const up = e => {
      const wasOne = this.ptrs.size === 1 && this.drag;
      const p = this.ptrs.get(e.pointerId);
      this.ptrs.delete(e.pointerId);
      if (wasOne && this.moved < 8 && this.drag.kind === 'pan' && p) this._tap(p.x, p.y);
      if (this.ptrs.size === 0) { this.drag = null; this.loupe = null; this.draw(); }
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  _hit(x, y) {
    let best = null, bd = 34;
    for (const L of this.layers) {
      if (!L.handles) continue;
      L.pts.forEach((pt, i) => {
        const s = this.toScreen(pt); const d = Math.hypot(s.x - x, s.y - (y - 56) - 0);
        const d2 = Math.hypot(s.x - x, s.y - y);
        const dd = Math.min(d, d2);
        if (dd < bd) { bd = dd; best = { layer: L, i }; }
      });
    }
    return best;
  }
  _tap(x, y) {
    const L = this.active;
    if (!L || L.pts.length >= this.maxPts) return;
    const n = this.toNorm(x, y);
    if (n.x < 0 || n.x > 1 || n.y < 0 || n.y > 1) return;
    L.pts.push(n); this.draw(); this.onChange(L);
  }
  zoomBy(f) { const mid = { x: this.W / 2, y: this.H / 2 }; const b = this.toNorm(mid.x, mid.y); this.v.s = Math.min(8, Math.max(1, this.v.s * f)); this.v.tx = mid.x - b.x * this.iw * this.v.s; this.v.ty = mid.y - b.y * this.ih * this.v.s; this.clamp(); this.draw(); }
  draw() {
    const g = this.ctx, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, this.W, this.H);
    g.fillStyle = '#000'; g.fillRect(0, 0, this.W, this.H);
    g.drawImage(this.img, this.v.tx, this.v.ty, this.iw * this.v.s, this.ih * this.v.s);
    for (const L of this.layers) this._layer(g, L);
    if (this.loupe && this.drag && this.drag.kind === 'pt') this._loupe(g);
  }
  _layer(g, L) {
    const P = L.pts.map(p => this.toScreen(p));
    if (!P.length) return;
    g.lineWidth = 2.5; g.strokeStyle = L.color; g.fillStyle = L.color; g.lineJoin = 'round';
    if (P.length > 1) {
      g.beginPath(); g.moveTo(P[0].x, P[0].y);
      for (let i = 1; i < P.length; i++) g.lineTo(P[i].x, P[i].y);
      if (L.close && P.length > 2) g.closePath();
      if (L.close && P.length > 2) { g.save(); g.globalAlpha = .18; g.fill(); g.restore(); }
      g.stroke();
    }
    if (L.sideLabels) {
      const n = L.close && P.length > 2 ? P.length : P.length - 1;
      for (let i = 0; i < n; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        const t = L.sideLabels[i]; if (!t) continue;
        this._tag(g, (a.x + b.x) / 2, (a.y + b.y) / 2, t, L.color);
      }
    }
    P.forEach((p, i) => {
      g.beginPath(); g.arc(p.x, p.y, 8, 0, 7); g.fillStyle = L.color; g.fill();
      g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
      if (L.numbers) { g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(String(i + 1), p.x, p.y + 4); }
    });
    if (L.centerLabel && P.length > 2) {
      const cx = P.reduce((s, p) => s + p.x, 0) / P.length, cy = P.reduce((s, p) => s + p.y, 0) / P.length;
      this._tag(g, cx, cy, L.centerLabel, L.color);
    }
  }
  _tag(g, x, y, text, color) {
    g.font = 'bold 14px system-ui,sans-serif'; g.textAlign = 'center';
    const w = g.measureText(text).width + 14;
    g.fillStyle = '#000c'; g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - 12, w, 24, 8) : g.rect(x - w / 2, y - 12, w, 24); g.fill();
    g.fillStyle = '#fff'; g.fillText(text, x, y + 5);
  }
  _loupe(g) {
    const R = 46, p = this.loupe, d = this.drag;
    const pt = d.layer.pts[d.i]; const s = this.toScreen(pt);
    const lx = Math.min(this.W - R - 6, Math.max(R + 6, p.x)), ly = p.y - 56 - R - 40 < R ? p.y + R + 40 : p.y - 56 - R - 40;
    g.save(); g.beginPath(); g.arc(lx, ly, R, 0, 7); g.clip();
    const z = 3;
    g.fillStyle = '#000'; g.fillRect(lx - R, ly - R, 2 * R, 2 * R);
    g.drawImage(this.img, lx - (s.x - this.v.tx) * z, ly - (s.y - this.v.ty) * z, this.iw * this.v.s * z, this.ih * this.v.s * z);
    g.restore();
    g.beginPath(); g.arc(lx, ly, R, 0, 7); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
    g.strokeStyle = d.layer.color; g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx - 12, ly); g.lineTo(lx + 12, ly); g.moveTo(lx, ly - 12); g.lineTo(lx, ly + 12); g.stroke();
  }
}
/* downscale any image/canvas/video frame source to a JPEG canvas */
function toCanvas(src, w, h, max) {
  const k = Math.min(1, (max || 1600) / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const canvasBlob = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q || 0.85));
const blobImage = (b) => new Promise((res, rej) => {
  const u = URL.createObjectURL(b); const i = new Image();
  i.onload = () => res(i); i.onerror = rej; i.src = u;
});
