'use strict';
/* ---------- export: CSV, PDF (pages drawn on canvas so Arabic shapes correctly), backup ---------- */
const b64 = (blob) => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });
const strB64 = (s) => b64(new Blob([s]));
async function deliver(name, mime, blob, how) {
  if (window.QNative) {
    const d = await b64(blob);
    if (how === 'wa') QNative.shareFile(name, mime, d, 'com.whatsapp');
    else if (how === 'share') QNative.shareFile(name, mime, d, '');
    else QNative.saveFile(name, mime, d);
  } else {
    const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
    toast('اتنزّل ' + name);
  }
}
function typeName(t) { return { len: 'مسافة', height: 'ارتفاع', area: 'مساحة', open: 'فتحة', angle: 'ميل' }[t] || t; }
function csvOf(p) {
  const rows = [['الاسم', 'النوع', 'الطول م', 'المساحة م²', 'المحيط م', 'العرض م', 'الارتفاع م', 'ملاحظة']];
  p.items.forEach(i => rows.push([i.name, typeName(i.type), i.value != null ? i.value.toFixed(3) : '', i.area != null ? i.area.toFixed(3) : '', i.perim != null ? i.perim.toFixed(3) : '', i.w != null ? i.w.toFixed(3) : '', i.h != null ? i.h.toFixed(3) : '', i.note || '']));
  return '\ufeff' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
}
/* Excel-readable workbook as HTML table (.xls); opens in Excel / WPS */
function xlsOf(p) {
  const rows = p.items.map(i => `<tr><td>${esc(i.name)}</td><td>${typeName(i.type)}</td><td>${i.value != null ? i.value.toFixed(3) : ''}</td><td>${i.area != null ? i.area.toFixed(3) : ''}</td><td>${i.perim != null ? i.perim.toFixed(3) : ''}</td><td>${esc(i.note || '')}</td></tr>`).join('');
  return '<html dir="rtl"><head><meta charset="utf-8"></head><body><table border="1"><tr><th>الاسم</th><th>النوع</th><th>الطول م</th><th>المساحة م²</th><th>المحيط م</th><th>ملاحظة</th></tr>' + rows + '</table></body></html>';
}
const esc = (s) => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

async function photoCanvas(photoId, items) {
  const ph = await DB.get('photos', photoId); if (!ph) return null;
  const im = await blobImage(ph.blob);
  const c = toCanvas(im, im.naturalWidth, im.naturalHeight, 1100); const g = c.getContext('2d');
  items.forEach(it => {
    const col = MODES[it.type].color; const P = it.pts.map(p => ({ x: p.x * c.width, y: p.y * c.height }));
    g.lineWidth = 4; g.strokeStyle = col; g.beginPath(); P.forEach((p, k) => k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
    if (it.type === 'area' || it.type === 'open') g.closePath(); g.stroke();
    P.forEach(p => { g.fillStyle = col; g.beginPath(); g.arc(p.x, p.y, 7, 0, 7); g.fill(); });
    const txt = it.name + ': ' + (it.value != null ? fmtLen(it.value) : fmtArea(it.area));
    g.font = 'bold 26px sans-serif'; g.direction = 'rtl';
    const cx = P.reduce((s, p) => s + p.x, 0) / P.length, cy = P.reduce((s, p) => s + p.y, 0) / P.length;
    const w = g.measureText(txt).width + 16; g.fillStyle = '#000c'; g.fillRect(cx - w / 2, cy - 18, w, 36); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(txt, cx, cy + 9);
  });
  return c;
}
async function reportPages(p) {
  const W = 794, H = 1123, pages = []; let c, g, y;
  const np = () => { c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.direction = 'rtl'; g.textAlign = 'right'; y = 60; pages.push(c); };
  const line = (t, size, col, bold) => { if (y > H - 60) np(); g.font = (bold ? 'bold ' : '') + size + 'px sans-serif'; g.fillStyle = col || '#222'; g.fillText(t, W - 50, y); y += size + 12; };
  np(); line('تقرير قياس: ' + p.name, 30, '#2b7a68', true); line(new Date(p.updated || Date.now()).toLocaleDateString('ar-EG'), 16, '#777');
  line('القياسات من صور وبتقريب (حوالي 2 إلى 5 سم في المتر). راجع بالمتر أو الليزر قبل التنفيذ.', 15, '#a66', false); y += 8;
  p.items.forEach(i => line(`${i.name} (${typeName(i.type)}): ` + (i.value != null ? fmtLen(i.value) : fmtArea(i.area) + (i.perim ? ' ، محيط ' + fmtLen(i.perim) : '')) + (i.note ? ' ، ' + i.note : ''), 19));
  const q = quantities(p); y += 10;
  q.lines.forEach(l => line(l, 18, '#2b7a68', true));
  const groups = {}; p.items.forEach(i => { if (i.photoId) (groups[i.photoId] = groups[i.photoId] || []).push(i); });
  for (const id in groups) { const pc = await photoCanvas(id, groups[id]); if (!pc) continue; np(); const k = Math.min((W - 100) / pc.width, (H - 120) / pc.height); g.drawImage(pc, 50, 60, pc.width * k, pc.height * k); }
  return pages;
}
/* minimal PDF writer: one JPEG per page */
async function pdfFromCanvases(cs) {
  const parts = [], offs = []; let len = 0; const enc = new TextEncoder();
  const push = (x) => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; push(n + ' 0 obj\n'); push(body); push('\nendobj\n'); };
  push('%PDF-1.4\n');
  const n = cs.length, kids = cs.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  for (let i = 0; i < n; i++) {
    const c = cs[i], jb = new Uint8Array(await (await canvasBlob(c, 0.82)).arrayBuffer()); const b = 3 + i * 3;
    obj(b, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im${i} ${b + 1} 0 R >> >> /Contents ${b + 2} 0 R >>`);
    offs[b + 1] = len; push(`${b + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jb.length} >>\nstream\n`); push(jb); push('\nendstream\nendobj\n');
    const cs2 = `q 595 0 0 842 0 0 cm /Im${i} Do Q`; obj(b + 2, `<< /Length ${cs2.length} >>\nstream\n${cs2}\nendstream`);
  }
  const total = 3 + n * 3; const xr = len; push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function backupBlob() {
  const projects = await DB.all('projects'), photos = await DB.all('photos');
  const ph = []; for (const x of photos) ph.push({ id: x.id, aspect: x.aspect, cal: x.cal, tilt: x.tilt, t: x.t, data: await b64(x.blob) });
  return new Blob([JSON.stringify({ app: 'qeyas', v: 1, projects, photos: ph, mats: S.get('mats', []) })], { type: 'application/json' });
}
async function restoreBackup(file) {
  const j = JSON.parse(await file.text()); if (j.app !== 'qeyas') throw new Error('bad');
  for (const p of j.projects) await DB.put('projects', p);
  for (const x of j.photos) { const bin = atob(x.data); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await DB.put('photos', { id: x.id, aspect: x.aspect, cal: x.cal, tilt: x.tilt, t: x.t, blob: new Blob([u], { type: 'image/jpeg' }) }); }
  if (j.mats) S.set('mats', j.mats);
}
