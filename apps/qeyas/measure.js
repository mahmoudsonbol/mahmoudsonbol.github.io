'use strict';
/* Measure flow: capture -> calibrate -> measure. State lives in MS. */
let MS = null;

function openMeasure(proj, onSaved) {
  MS = { proj, onSaved, root: el('div', { class: 'mscreen' }), stream: null, tilt: null, photoId: null };
  document.body.append(MS.root);
  window.__qBack = () => { closeMeasure(); return true; };
  stepCapture();
}
function closeMeasure() {
  if (!MS) return;
  stopStream();
  Tilt.subs.delete(MS.tiltSub);
  MS.root.remove(); MS = null; window.__qBack = null;
  if (window.__rerender) window.__rerender();
}
function stopStream() {
  if (MS && MS.stream) { MS.stream.getTracks().forEach(t => t.stop()); MS.stream = null; }
}
function mclear() { MS.root.replaceChildren(); if (MS.viewer) MS.viewer = null; }
function mbar(title, extra) {
  return el('div', { class: 'mbar' },
    el('button', { class: 'ico', onclick: closeMeasure, 'aria-label': 'إغلاق' }, '✕'),
    el('div', { class: 'grow', style: 'font-weight:700' }, title), extra || null);
}

/* tilt text for live framing */
function tiltInfo() {
  const e = Tilt.uprightErr();
  if (!e) return { cls: '', text: 'حساس الميل مش شغال، قوّم الموبايل بنظرك', e: null };
  const worst = Math.max(e.pitch, e.roll);
  if (worst <= 3) return { cls: 'good', text: 'مستوي ✓', e };
  if (worst <= 8) return { cls: 'warn', text: `ميل بسيط ${worst.toFixed(0)}°، قوّمه شوية`, e };
  return { cls: 'bad', text: `الموبايل مائل ${worst.toFixed(0)}°، قوّمه قبل ما تصوّر`, e };
}

function stepCapture() {
  mclear();
  const hud = el('div', { class: 'pill' }, 'بيفتح الكاميرا…');
  const stage = el('div', { class: 'mstage' });
  const video = el('video', { playsinline: true, muted: true, autoplay: true });
  const lv = el('div', { class: 'level' }, el('b'), el('u'), el('i'));
  stage.append(video, el('div', { class: 'mhud' }, hud), lv);
  const file = el('input', { type: 'file', accept: 'image/*', style: 'display:none' });
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0]; if (!f) return;
    try { const im = await blobImage(f); stopStream(); MS.tilt = null; stepCalibrate(toCanvas(im, im.naturalWidth, im.naturalHeight, 1600)); }
    catch (e) { toast('مقدرتش أفتح الصورة'); }
  });
  const shutter = el('button', { class: 'shutter', 'aria-label': 'صوّر', disabled: true, onclick: () => {
    if (!video.videoWidth) return;
    MS.tilt = tiltInfo().e;
    const c = toCanvas(video, video.videoWidth, video.videoHeight, 1600);
    stopStream(); stepCalibrate(c);
  } });
  MS.root.append(mbar('صوّر الحاجة'), stage,
    el('div', { class: 'mfoot' }, shutter,
      el('div', { class: 'row' }, el('button', { class: 'btn sec grow', onclick: () => file.click() }, 'اختار من المعرض'), file)));
  Tilt.start();
  const upd = () => {
    const t = tiltInfo(); hud.textContent = t.text; hud.className = 'pill';
    hud.style.background = t.cls === 'good' ? '#2b7a68d9' : t.cls === 'warn' ? '#c88a1dd9' : t.cls === 'bad' ? '#c0303cd9' : '#000b';
    const e = Tilt.uprightErr();
    const i = lv.querySelector('i');
    if (e) {
      const bx = Math.max(-1, Math.min(1, (Tilt.gamma || 0) / 20)), by = Math.max(-1, Math.min(1, (Tilt.beta - 90) / 20));
      i.style.transform = `translate(${bx * 32}px,${by * 32}px)`;
      i.style.background = t.cls === 'good' ? '#5fe0bf' : t.cls === 'warn' ? '#ffcb5a' : '#ff6670';
    }
  };
  MS.tiltSub = upd; Tilt.subs.add(upd); upd();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    hud.textContent = 'الكاميرا المباشرة مش متاحة، اختار صورة من المعرض'; return;
  }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
    .then(st => {
      if (!MS) { st.getTracks().forEach(t => t.stop()); return; }
      MS.stream = st; video.srcObject = st; video.play().catch(() => {});
      shutter.disabled = false; upd();
    })
    .catch(() => { hud.textContent = 'الكاميرا مقفولة أو مش مسموحة، اختار صورة من المعرض'; });
}

/* ---------- calibration ---------- */
const REF_SEG = [
  { k: 'door', label: 'ارتفاع باب 210 سم', len: 2.10 },
  { k: 'a4l', label: 'طول A4: 29.7 سم', len: 0.297 },
  { k: 'a4w', label: 'عرض A4: 21 سم', len: 0.21 },
  { k: 'card', label: 'عرض كارت: 8.56 سم', len: 0.0856 },
  { k: 'custom', label: 'مقاس آخر', len: null },
];
const REF_RECT = [
  { k: 'a4', label: 'ورقة A4 (21 × 29.7)', w: 0.21, h: 0.297 },
  { k: 'card', label: 'كارت بنك (8.56 × 5.4)', w: 0.0856, h: 0.054 },
  { k: 'door', label: 'باب (90 × 210)', w: 0.90, h: 2.10 },
  { k: 'custom', label: 'مقاس آخر', w: null, h: null },
];

function stepCalibrate(canvas) {
  mclear();
  MS.canvas = canvas; MS.aspect = canvas.width / canvas.height; MS.cal = null; MS.photoId = null;
  const hud = el('div', { class: 'pill' });
  const stage = el('div', { class: 'mstage' });
  stage.append(el('div', { class: 'mhud' }, hud));
  const foot = el('div', { class: 'mfoot' });
  MS.root.append(mbar('المرجع'), stage, foot);
  const V = new Viewer(stage, canvas); MS.viewer = V;
  stage.insertBefore(V.cv, stage.firstChild);
  const layer = { pts: [], color: '#5fe0bf', close: false, handles: true, numbers: true };
  V.layers = [layer]; V.active = layer;
  let method = S.get('calmethod', 'rect'), refKey = null, custom = { len: '', w: '', h: '' };
  const state = { seg: 'door', rect: 'a4' };
  const need = () => method === 'rect' ? 4 : 2;
  function dims() {
    if (method === 'seg') {
      const r = REF_SEG.find(x => x.k === state.seg);
      const len = r.len != null ? r.len : (numIn(custom.len) != null ? numIn(custom.len) / 100 : null);
      return len > 0 ? { kind: 'scale', len } : null;
    }
    const r = REF_RECT.find(x => x.k === state.rect);
    const w = r.w != null ? r.w : (numIn(custom.w) != null ? numIn(custom.w) / 100 : null);
    const h = r.h != null ? r.h : (numIn(custom.h) != null ? numIn(custom.h) / 100 : null);
    return w > 0 && h > 0 ? { kind: 'rect', w, h } : null;
  }
  function render() {
    V.maxPts = need(); layer.pts.length = Math.min(layer.pts.length, need());
    const n = layer.pts.length;
    hud.textContent = n < need()
      ? (method === 'rect' ? `اضغط ركن ${n + 1} من 4 (ابدأ من أعلى اليسار وامشي مع عقارب الساعة)` : `اضغط طرف ${n + 1} من 2 للحاجة المعروفة`)
      : 'اسحب النقط لو محتاج تظبطها، وبعدين ثبّت المرجع';
    const list = method === 'rect' ? REF_RECT : REF_SEG;
    const cur = method === 'rect' ? state.rect : state.seg;
    foot.replaceChildren(...[
      el('div', { class: 'seg' },
        el('button', { class: method === 'rect' ? 'on' : '', onclick: () => { method = 'rect'; S.set('calmethod', method); render(); } }, '4 نقط (أدق)'),
        el('button', { class: method === 'seg' ? 'on' : '', onclick: () => { method = 'seg'; S.set('calmethod', method); render(); } }, 'نقطتين')),
      el('div', { class: 'list-sel' }, list.map(r => el('button', { class: 'btn sm ' + (r.k === cur ? '' : 'sec'), onclick: () => { if (method === 'rect') state.rect = r.k; else state.seg = r.k; render(); } }, r.label))),
      cur === 'custom' ? (method === 'seg'
        ? el('input', { type: 'text', inputmode: 'decimal', placeholder: 'الطول بالسنتيمتر', value: custom.len, oninput: e => { custom.len = e.target.value; chk(); } })
        : el('div', { class: 'row' },
            el('input', { type: 'text', inputmode: 'decimal', placeholder: 'العرض سم', value: custom.w, style: 'flex:1', oninput: e => { custom.w = e.target.value; chk(); } }),
            el('input', { type: 'text', inputmode: 'decimal', placeholder: 'الطول سم', value: custom.h, style: 'flex:1', oninput: e => { custom.h = e.target.value; chk(); } }))) : null,
      el('div', { class: 'row' },
        el('button', { class: 'btn sec', onclick: () => { layer.pts.pop(); V.draw(); render(); } }, 'امسح نقطة'),
        el('button', { class: 'btn grow', id: 'okcal', onclick: confirmCal }, 'ثبّت المرجع')),
      el('div', { class: 'row' }, el('button', { class: 'btn sec sm', onclick: () => V.zoomBy(1.6) }, 'تكبير'), el('button', { class: 'btn sec sm', onclick: () => V.zoomBy(1 / 1.6) }, 'تصغير'),
        el('button', { class: 'btn sec sm', onclick: stepCapture }, 'صورة جديدة'))].filter(Boolean));
    chk(); V.draw();
  }
  function chk() { const b = $('#okcal', foot); if (b) b.disabled = !(layer.pts.length === need() && dims()); }
  function confirmCal() {
    const d = dims(); if (!d || layer.pts.length !== need()) return;
    MS.cal = Object.assign({ pts: layer.pts.map(p => ({ x: p.x, y: p.y })) }, d);
    if (!makeMapper(MS.cal, MS.aspect)) { toast('النقط مش مظبوطة، جرّب تاني'); return; }
    stepMeasure();
  }
  let last=-1;
  V.onChange = () => { if (layer.pts.length !== last) { last = layer.pts.length; render(); } else chk(); };
  render();
}

/* ---------- measuring ---------- */
const MODES = {
  len:    { label: 'مسافة',  n: 2,  color: '#5fe0bf', hint: 'اضغط بداية ونهاية المسافة (طول حائط، عرض باب…)' },
  height: { label: 'ارتفاع', n: 2,  color: '#ffcb5a', hint: 'اضغط أسفل وأعلى (سقف، باب، حائط)' },
  area:   { label: 'مساحة',  n: 99, color: '#7fb6ff', hint: 'اضغط أركان الشكل بالترتيب، 3 نقط على الأقل' },
  open:   { label: 'فتحة',   n: 4,  color: '#ff9bd0', hint: 'باب أو شباك: اضغط 4 أركان (تتخصم من مساحة الحيطة)' },
};
function stepMeasure() {
  mclear();
  const mapper = makeMapper(MS.cal, MS.aspect);
  const hud = el('div', { class: 'pill' });
  const stage = el('div', { class: 'mstage' }); stage.append(el('div', { class: 'mhud' }, hud));
  const foot = el('div', { class: 'mfoot' });
  const saved = MS.saved || (MS.saved = []);
  MS.root.append(mbar('قيس', el('button', { class: 'btn sm', onclick: finish }, 'خلاص (' + (saved.length) + ')')), stage, foot);
  const V = new Viewer(stage, MS.canvas); MS.viewer = V; stage.insertBefore(V.cv, stage.firstChild);
  let mode = 'len';
  let layer = null;
  const cur = { name: '', note: '', audio: null };
  const calL = { pts: MS.cal.pts, color: '#888', close: MS.cal.kind === 'rect', handles: false };
  function reset() { layer = { pts: [], color: MODES[mode].color, close: mode === 'area' || mode === 'open', handles: true, numbers: true }; V.active = layer; V.maxPts = MODES[mode].n; V.layers = [calL, ...saved.map(s => s.layer), layer]; }
  function calc() {
    const m = layer.pts.map(mapper);
    if (mode === 'len' || mode === 'height') return layer.pts.length === 2 ? { value: dist2(m[0], m[1]) } : null;
    if (mode === 'area') return layer.pts.length >= 3 ? { area: polyArea(m), perim: polyPerim(m) } : null;
    if (mode === 'open') return layer.pts.length === 4 ? { area: polyArea(m), w: dist2(m[0], m[1]), h: dist2(m[1], m[2]) } : null;
  }
  function labelNow() {
    const r = calc();
    layer.sideLabels = null; layer.centerLabel = null;
    if (!r) return;
    const m = layer.pts.map(mapper);
    if (mode === 'len' || mode === 'height') layer.sideLabels = [fmtLen(r.value)];
    else { layer.sideLabels = m.map((p, i) => fmtLen(dist2(p, m[(i + 1) % m.length]))); layer.centerLabel = fmtArea(r.area); }
  }
  function render() {
    labelNow();
    const r = calc();
    const t = tiltInfo();
    hud.textContent = r ? '' : MODES[mode].hint; hud.style.display = r ? 'none' : '';
    foot.replaceChildren(...[
      el('div', { class: 'seg' }, Object.keys(MODES).map(k => el('button', { class: k === mode ? 'on' : '', onclick: () => { mode = k; reset(); render(); } }, MODES[k].label))),
      r ? el('div', { class: 'row' },
        el('div', { class: 'big-n grow' }, r.value != null ? fmtLen(r.value) : fmtArea(r.area)),
        el('div', { class: 'mut' }, r.value != null ? fmtAll(r.value) : (r.perim != null ? 'المحيط ' + fmtLen(r.perim) : `${fmtLen(r.w)} × ${fmtLen(r.h)}`))) : null,
      MS.tilt && Math.max(MS.tilt.pitch, MS.tilt.roll) > 5 ? el('div', { class: 'warn' }, `الصورة اتصورت والموبايل مائل ${Math.max(MS.tilt.pitch, MS.tilt.roll).toFixed(0)}°، الدقة أقل. الأحسن تعيد التصوير.`) : null,
      r ? el('input', { type: 'text', placeholder: 'اسم القياس (مثلاً: حائط الصالة)', value: cur.name, oninput: e => cur.name = e.target.value }) : null,
      r ? el('div', { class: 'row' },
        el('input', { type: 'text', placeholder: 'ملاحظة', value: cur.note, style: 'flex:1', oninput: e => cur.note = e.target.value }),
        voiceBtn(cur, render)) : null,
      el('div', { class: 'row' },
        el('button', { class: 'btn sec', onclick: () => { layer.pts.pop(); V.draw(); render(); } }, 'تراجع'),
        el('button', { class: 'btn grow', disabled: !r, onclick: () => commit(r) }, 'احفظ القياس'),
        el('button', { class: 'btn sec sm', onclick: () => V.zoomBy(1.6) }, '＋'), el('button', { class: 'btn sec sm', onclick: () => V.zoomBy(1 / 1.6) }, '－'))].filter(Boolean));
    V.draw();
  }
  function commit(r) {
    const it = { id: uid(), type: mode, name: cur.name.trim() || (MODES[mode].label + ' ' + (saved.length + 1)), note: cur.note.trim(), audio: cur.audio, pts: layer.pts.map(p => ({ x: p.x, y: p.y })), t: Date.now() };
    Object.assign(it, r);
    saved.push({ item: it, layer: Object.assign({}, layer, { handles: false, numbers: false }) });
    cur.name = ''; cur.note = ''; cur.audio = null;
    toast('اتحفظ');
    reset(); render();
  }
  async function finish() {
    if (!saved.length) { closeMeasure(); return; }
    const pid = uid();
    const blob = await canvasBlob(MS.canvas, 0.85);
    await DB.put('photos', { id: pid, blob, aspect: MS.aspect, cal: MS.cal, tilt: MS.tilt, t: Date.now() });
    const proj = MS.proj;
    saved.forEach(s => { s.item.photoId = pid; proj.items.push(s.item); });
    proj.updated = Date.now();
    await DB.put('projects', proj);
    toast('اتحفظ ' + saved.length + ' قياس');
    closeMeasure();
  }
  V.onChange = () => { render(); };
  reset(); render();
}

/* voice note: records audio with MediaRecorder, stored as base64 data URL */
function voiceBtn(cur, rerender) {
  if (!window.MediaRecorder || !navigator.mediaDevices) return null;
  if (cur.audio) return el('button', { class: 'btn sec sm', onclick: () => { cur.audio = null; rerender(); } }, '🎙 اتسجل ✕');
  const b = el('button', { class: 'btn sec sm' }, '🎙 صوت');
  let rec = null, chunks = [], st = null;
  b.addEventListener('click', async () => {
    if (rec) { rec.stop(); return; }
    try {
      st = await navigator.mediaDevices.getUserMedia({ audio: true });
      rec = new MediaRecorder(st); chunks = [];
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => {
        st.getTracks().forEach(t => t.stop());
        const bl = new Blob(chunks, { type: rec.mimeType || 'audio/webm' }); rec = null;
        const fr = new FileReader(); fr.onload = () => { cur.audio = fr.result; rerender(); }; fr.readAsDataURL(bl);
      };
      rec.start(); b.textContent = '⏹ وقف'; setTimeout(() => { if (rec && rec.state === 'recording') rec.stop(); }, 60000);
    } catch (e) { toast('المايك مش مسموح'); }
  });
  return b;
}
