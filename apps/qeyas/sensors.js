'use strict';
/* Tilt from device orientation. Portrait upright: beta ~ 90, gamma ~ 0. */
const Tilt = {
  beta: null, gamma: null, ok: false, subs: new Set(), started: false,
  start() {
    if (this.started) return; this.started = true;
    const h = (e) => {
      if (e.beta == null || e.gamma == null) return;
      this.beta = e.beta; this.gamma = e.gamma; this.ok = true;
      this.subs.forEach(f => f(this));
    };
    window.addEventListener('deviceorientation', h, true);
  },
  /* camera held upright, looking at a wall: pitch error and roll error in degrees */
  uprightErr() {
    if (!this.ok) return null;
    const land = Math.abs(this.gamma) > 45 && Math.abs(this.beta) < 45; // landscape
    if (land) return { pitch: Math.abs(Math.abs(this.gamma) - 90), roll: Math.abs(this.beta), land: true };
    return { pitch: Math.abs(this.beta - 90), roll: Math.abs(this.gamma), land: false };
  },
  /* phone lying on a surface: slope of that surface from horizontal */
  slopeDeg() {
    if (!this.ok) return null;
    const b = this.beta * Math.PI / 180, g = this.gamma * Math.PI / 180;
    const c = Math.cos(b) * Math.cos(g);
    return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
  },
  /* phone standing on its long edge against a wall: wall lean from vertical (beta based) */
  leanDeg() { return this.ok ? this.beta - 90 : null; },
};
