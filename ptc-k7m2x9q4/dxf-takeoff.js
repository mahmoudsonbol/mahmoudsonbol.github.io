/* dxf-takeoff.js - يقرأ DXF ويطلع حصر الحديد. يشتغل في المتصفح (Web Worker) وفي Node.
 * الاستخدام:
 *   const res = await DxfTakeoff.runInWorker(arrayBufferOrText, onProgress);
 *   // أو بدون Worker: DxfTakeoff.analyze(text)
 * الناتج: { rows, totalsByElement, totalsByGroup, grandTotalKg, rangeKg:{low,high}, notes }
 * كل صف: {element, group, floor, flight, detail, mark, count, mult, totalCount, dia, spacing, lengthMm, weightKg, flags}
 *   element = نوع العنصر زي الرسم (قاعدة/كمرة أرضية/عمود/كمرة/سلّم-عمود/سلّم-سقف)
 *   group   = بعد قاعدة محمود: سلالم الأعمدة تتعد عمود، سلالم السقف تتعد سقف.
 *   flight  = اسم القلبة من عنوان التفصيلة (S1..S4). التجميع منها: S3 → سقف، أي قلبة تانية → أعمدة،
 *             وملاحظة الصبّ fallback بس لو القلبة مش مسمّاة. flightCheck.warnings بتحذّر لو نمط الدور ناقص.
 */
function __dxfTakeoffCore(root) {
  'use strict';

  function parseDxf(text) {
    // يرجع كيانات: TEXT / MTEXT / LWPOLYLINE فقط من قسم ENTITIES
    const lines = text.split(/\r?\n/);
    const n = lines.length;
    const ents = [];
    let i = 0, inEnt = false, cur = null;
    function flush() { if (cur) { ents.push(cur); cur = null; } }
    for (; i + 1 < n; i += 2) {
      const code = parseInt(lines[i], 10);
      const val = lines[i + 1];
      if (code === 0) {
        const v = val.trim();
        flush();
        if (v === 'SECTION') continue;
        if (v === 'ENDSEC') { inEnt = false; continue; }
        if (inEnt && (v === 'TEXT' || v === 'MTEXT' || v === 'LWPOLYLINE')) cur = { type: v, layer: '', text: '', x: 0, y: 0, pts: [], _px: null };
        continue;
      }
      if (code === 2 && !inEnt && val.trim() === 'ENTITIES') { inEnt = true; continue; }
      if (!cur) continue;
      switch (code) {
        case 8: cur.layer = val.trim(); break;
        case 1: cur.text = (cur.text || '') + val; break;
        case 3: if (cur.type === 'MTEXT') cur.text = val + cur.text; break;
        case 10:
          if (cur.type === 'LWPOLYLINE') cur._px = parseFloat(val); else cur.x = parseFloat(val);
          break;
        case 20:
          if (cur.type === 'LWPOLYLINE') { if (cur._px !== null) cur.pts.push([cur._px, parseFloat(val)]); cur._px = null; }
          else cur.y = parseFloat(val);
          break;
      }
    }
    flush();
    return ents;
  }

  function cleanText(t) {
    return t.replace(/\\P/g, ' ').replace(/\{?\\[A-Za-z][^;]*;/g, '').replace(/[{}]/g, '').replace(/%%[cC]/g, 'Ø').trim();
  }

  // اسم القلبة من عنوان التفصيلة: STAIR RFT S3 / STAIR S4 → S3 / S4
  function flightOf(s) {
    const m = String(s || '').match(/STAIR\s*(?:RFT\s*)?S(\d+)/i);
    return m ? 'S' + m[1] : null;
  }
  function catOf(s) {
    if (/RFT FOR \( F\d/.test(s)) return 'footing';
    if (/GROUND BEAMS/.test(s)) return 'groundbeam';
    if (/STAIR/.test(s)) {
      // قاعدة محمود: التجميع من اسم القلبة في عنوان التفصيلة — S3 بند السقف، وأي قلبة تانية بند الأعمدة.
      // ملاحظة الصبّ (cast with the SLAB/COLUMNS) تبقى fallback بس لو القلبة مش مسمّاة S1..S4.
      const fl = flightOf(s);
      if (fl) return fl === 'S3' ? 'stair-slab' : 'stair-col';
      return /cast with the SLAB/i.test(s) ? 'stair-slab' : 'stair-col';
    }
    if (/WITH STAIRS|BM-\d/.test(s)) return 'beam';
    if (/RFT FOR \( (C|PC)/.test(s)) return 'column';
    return null;
  }
  function floorOf(s, cat) {
    let m = s.match(/\d\d-(BASEMENT|GROUND|FIRST)/);
    if (m) return m[1];
    m = s.match(/STAIR RFT S\d+ - (BASEMENT|GROUND|FIRST|ROOF)/i);
    if (m) return m[1].toUpperCase();
    if (cat === 'footing' || cat === 'groundbeam') return 'FOUNDATION';
    if (cat === 'column') return 'ALL LEVELS';
    return '?';
  }
  const ELEMENT_AR = { footing: 'قاعدة', groundbeam: 'كمرة أرضية', column: 'عمود', beam: 'كمرة', 'stair-col': 'سلّم (مع الأعمدة)', 'stair-slab': 'سلّم (مع السقف)' };
  const GROUP_AR = { footing: 'قاعدة', groundbeam: 'كمرة', column: 'عمود', beam: 'كمرة', 'stair-col': 'عمود', 'stair-slab': 'سقف' };

  function analyze(text) {
    const notes = [];
    const ents = parseDxf(text);
    const texts = [], frames = [];
    for (const e of ents) {
      if (e.type === 'LWPOLYLINE') {
        if (e.layer === 'SD-FRAME' && e.pts.length) {
          const xs = e.pts.map(p => p[0]), ys = e.pts.map(p => p[1]);
          frames.push([Math.min(...xs) - 600, Math.min(...ys) - 600, Math.max(...xs) + 600, Math.max(...ys) + 600]);
        }
      } else {
        texts.push({ layer: e.layer, x: e.x, y: e.y, t: e.type === 'MTEXT' ? cleanText(e.text) : e.text.trim() });
      }
    }
    if (!frames.length) notes.push('مفيش إطارات SD-FRAME في الملف: التصنيف بالعناصر مش هيشتغل.');
    frames.sort((a, b) => (a[2] - a[0]) * (a[3] - a[1]) - (b[2] - b[0]) * (b[3] - b[1]));
    const titles = texts.filter(t => t.layer === 'SD-TITLE');
    const inF = (f, x, y) => f[0] <= x && x <= f[2] && f[1] <= y && y <= f[3];
    const finfo = new Map();
    for (const f of frames) {
      const s = titles.filter(t => inF(f, t.x, t.y)).map(t => t.t).join(' | ');
      const cat = catOf(s);
      const m = s.match(/(?:NO\.|NUM)\s*=\s*(\d+)/);
      finfo.set(f, { cat, mult: m ? parseInt(m[1], 10) : 1, s, floor: floorOf(s, cat), flight: flightOf(s) });
    }
    const catFrames = frames.filter(f => finfo.get(f).cat);

    // تحقق صريح من نمط القلبات لكل دور: S1+S2+S3 أو S4+S2+S3. لو ناقص → تحذير، ومفيش تخمين.
    const flightsByFloor = {}, noFlightFloors = {};
    for (const f of frames) {
      const fi = finfo.get(f);
      if (!fi || !fi.cat || !/^stair-/.test(fi.cat)) continue;
      if (fi.flight) (flightsByFloor[fi.floor] = flightsByFloor[fi.floor] || []).push(fi.flight);
      else if (/STAIR\s*RFT/i.test(fi.s)) noFlightFloors[fi.floor] = (noFlightFloors[fi.floor] || 0) + 1;
      // تفصيلات زي «RFT FOR (B2) WITH STAIRS» مش قلبة أصلًا: بتفضل تتصنّف زي الأول ومش داخلة في التحقق.
    }
    const flightWarnings = [];
    for (const flr of Object.keys(flightsByFloor)) {
      const set = Array.from(new Set(flightsByFloor[flr])).sort();
      flightsByFloor[flr] = set;
      const miss = [];
      if (set.indexOf('S2') < 0) miss.push('S2');
      if (set.indexOf('S3') < 0) miss.push('S3');
      if (set.indexOf('S1') < 0 && set.indexOf('S4') < 0) miss.push('S1 أو S4');
      if (miss.length) flightWarnings.push('⚠ دور ' + flr + ': ناقص ' + miss.join(' + ') + ' — اتحسب الموجود بس، راجع الرسم.');
    }
    for (const flr of Object.keys(noFlightFloors)) {
      flightWarnings.push('⚠ دور ' + flr + ': ' + noFlightFloors[flr] + ' تفصيلة سلّم من غير اسم قلبة S1..S4 — اتصنّفت من ملاحظة الصبّ (fallback).');
    }
    function ginfo(x, y) {
      for (const f of frames) if (inF(f, x, y)) { const fi = finfo.get(f); if (fi.cat) return { f, fi, fallback: false }; }
      // فريم صغير برا الإطار الكبير (زي مقاطع القواعد): أقرب إطار له تصنيف في نفس عمود X
      let best = null, bd = Infinity;
      for (const f of catFrames) if (f[0] <= x && x <= f[2]) {
        const d = y > f[3] ? y - f[3] : (y < f[1] ? f[1] - y : 0);
        if (d < bd) { bd = d; best = f; }
      }
      if (best && bd < 8000) return { f: best, fi: finfo.get(best), fallback: true };
      return { f: null, fi: null, fallback: false };
    }
    const Ls = texts.filter(t => /^L=\d+$/.test(t.t.replace(/\s/g, ''))).map(t => ({ x: t.x, y: t.y, L: parseInt(t.t.replace(/\D/g, ''), 10), g: null }));
    for (const l of Ls) l.g = ginfo(l.x, l.y).f;

    const pat = /^\((\d+)\)\s*(\d+)\s*([TR])\s*(\d+)(?:\s*@\s*([\d/]+))?(.*)$/;
    const rows = [];
    let unplaced = 0, noLen = 0;
    for (const t of texts) {
      const s = t.t;
      if (!/^\(\d+\)\s*\d+\s*[TR]\s*\d/.test(s)) continue;
      const m = s.match(pat); if (!m) continue;
      let L = null; const lm = m[6].match(/L\s*=\s*(\d+)/); if (lm) L = parseInt(lm[1], 10);
      const g = ginfo(t.x, t.y);
      if (!g.fi) { unplaced++; notes.push('ماركة مش واقعة في أي تفصيلة، اتتجاهلت: ' + s); continue; }
      if (L === null) {
        let best = null, bd = Infinity;
        for (const l of Ls) if (l.g === g.f && Math.abs(l.x - t.x) < 500 && t.y - l.y > 0 && t.y - l.y < 700) {
          const d = Math.abs(l.x - t.x) + Math.abs(l.y - t.y); if (d < bd) { bd = d; best = l; }
        }
        if (best) L = best.L;
      }
      if (L === null) { noLen++; notes.push('ماركة من غير طول، اتتجاهلت: ' + s); continue; }
      rows.push({
        mark: parseInt(m[1], 10), count: parseInt(m[2], 10), dia: parseInt(m[4], 10), type: m[3],
        spacing: m[5] || '', lengthMm: L, cat: g.fi.cat, mult: g.fi.mult, floor: g.fi.floor, flight: g.fi.flight || '',
        detail: g.fi.s.split(' | ').find(x => /DETAIL|STAIR|GROUND BEAMS/.test(x)) || '', frame: g.f, x: t.x, y: t.y, fallback: g.fallback
      });
    }
    const w = r => r.count * r.mult * r.lengthMm / 1000 * r.dia * r.dia / 162.2;
    // تكرار: نفس الماركة بنفس (عدد/قطر/طول) في نفس التفصيلة تتعد مرة. كانات المناطق (R + @) كل ظهور منطقة لوحده.
    const seen = new Set(), kept = [];
    let high = 0, low = 0; const seenLow = new Set();
    rows.forEach((r, idx) => {
      high += w(r);
      const kl = r.frame.join(',') + '|' + r.mark;
      if (!seenLow.has(kl)) { seenLow.add(kl); low += w(r); }
      const k = (r.dia === 8 && r.spacing) ? 'z' + idx : r.frame.join(',') + '|' + r.mark + '|' + r.count + '|' + r.dia + '|' + r.lengthMm;
      if (seen.has(k)) return; seen.add(k); kept.push(r);
    });
    const out = kept.map(r => {
      const flags = [];
      if (r.fallback) flags.push('starter/مقطع القاعدة: الرسم بيقول STARTERS ليست في الـBBS');
      return {
        element: ELEMENT_AR[r.cat], group: GROUP_AR[r.cat], floor: r.floor, flight: r.flight || '', detail: r.detail.slice(0, 70), mark: r.mark,
        count: r.count, mult: r.mult, totalCount: r.count * r.mult, dia: r.dia, spacing: r.spacing, lengthMm: r.lengthMm,
        weightKg: Math.round(w(r) * 100) / 100, flags
      };
    });
    const sum = (key) => { const o = {}; for (const r of out) o[r[key]] = (o[r[key]] || 0) + r.weightKg; for (const k in o) o[k] = Math.round(o[k] * 10) / 10; return o; };
    const grand = Math.round(out.reduce((a, r) => a + r.weightKg, 0) * 10) / 10;
    const starterKg = Math.round(out.filter(r => r.flags.length).reduce((a, r) => a + r.weightKg, 0) * 10) / 10;
    notes.push('الرسم فيه ملاحظة STARTERS (not in the BBS): أسياخ الـstarters عند القواعد (' + starterKg + ' كجم) متحسوبة هنا ومعلّمة flags. لو مش عايزها اطرحها.');
    notes.push('النطاق: الأدنى = تكرار الماركة في نفس التفصيلة يتعد مرة واحدة (حتى لو كانات مناطق)، الأعلى = كل نص يتعد. الرقم الأساسي وسط بينهم.');
    notes.push('شبكات البلاطات (SD OF ROOF/GROUND/FIRST و SOG MESH) مفيهاش ماركات نصية: غير محسوبة، لازم إدخال يدوي.');
    notes.push('الأطوال L= من نص الرسم زي ما هي، والوزن = العدد×الطول×القطر²/162.2.');
    notes.push('الضرب في NO. بيتم من عنوان التفصيلة (NO. أو NUM)، ومحتاج تأكيد مهندس إنه بيضرب كل ماركات التفصيلة.');
    notes.push('كانات العمود في ترميزين (قديم وجديد، مثال 35-37 و369/370) ممكن يتكرروا: الدقة ±15% تقريباً في الأعمدة.');
    if (unplaced || noLen) notes.push('اتتجاهل ' + unplaced + ' ماركة برا التفاصيل و' + noLen + ' من غير طول.');
    for (const wmsg of flightWarnings) notes.push(wmsg);
    return {
      rows: out, totalsByElement: sum('element'), totalsByGroup: sum('group'), grandTotalKg: grand,
      flightCheck: { byFloor: flightsByFloor, warnings: flightWarnings },
      rangeKg: { low: Math.round(low), high: Math.round(high) }, markTextsParsed: rows.length, notes
    };
  }

  root.DxfTakeoff = root.DxfTakeoff || {};
  root.DxfTakeoff.analyze = analyze;
  root.DxfTakeoff.parseDxf = parseDxf;
}
(function (g) {
  __dxfTakeoffCore(g);
  g.DxfTakeoff.runInWorker = function (input, onProgress) {
    return new Promise(function (resolve, reject) {
      var body = function () {
        self.onmessage = function (ev) {
          try {
            self.postMessage({ progress: 'read' });
            var text = ev.data.text;
            if (!text) text = new TextDecoder('windows-1252').decode(ev.data.buf);
            self.postMessage({ progress: 'analyze' });
            self.postMessage({ result: self.DxfTakeoff.analyze(text) });
          } catch (e) { self.postMessage({ error: String((e && e.message) || e) }); }
        };
      };
      var code = __dxfTakeoffCore.toString() + ';__dxfTakeoffCore(self);(' + body.toString() + ')();';
      var url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      var w = new Worker(url);
      function done() { URL.revokeObjectURL(url); w.terminate(); }
      w.onmessage = function (ev) {
        var d = ev.data;
        if (d.progress && onProgress) onProgress(d.progress);
        if (d.result) { done(); resolve(d.result); }
        if (d.error) { done(); reject(new Error(d.error)); }
      };
      w.onerror = function (e) { done(); reject(new Error(e.message)); };
      if (typeof input === 'string') w.postMessage({ text: input }); else w.postMessage({ buf: input }, [input]);
    });
  };
  if (typeof module !== 'undefined') module.exports = g.DxfTakeoff;
})(typeof self !== 'undefined' ? self : globalThis);
