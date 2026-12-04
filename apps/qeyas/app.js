'use strict';
const app = $('#app');
let view = { name: 'list' };
const go = (v) => { view = v; render(); window.scrollTo(0, 0); };
window.__rerender = () => render();
document.addEventListener('backbutton', () => {});
window.__qBack = null;
const _back = () => { if (window.__qBack) { window.__qBack(); return true; } if (view.name !== 'list') { go(view.name === 'sub' ? { name: 'proj', id: view.id } : { name: 'list' }); return true; } return false; };
window.__qBack2 = _back;
Object.defineProperty(window, '__qBackFn', { value: _back });
let _mb = null;
Object.defineProperty(window, '__qBack', { get() { return _mb || (view.name !== 'list' ? () => { go(view.name === 'sub' ? { name: 'proj', id: view.id } : { name: 'list' }); } : null); }, set(v) { _mb = v; } });

const mats = () => S.get('mats', [{ n: 'سيراميك أرضيات', unit: 'م²', price: 250, waste: 10 }, { n: 'دهان', unit: 'م²', price: 40, waste: 5 }, { n: 'بياض محارة', unit: 'م²', price: 90, waste: 7 }]);
const money = (v) => (Math.round(v * 100) / 100).toLocaleString('en') + ' ج';

function quantities(p) {
  const q = p.q || {};
  const A = (r) => p.items.filter(i => i.type === 'area' && (i.role || 'floor') === r).reduce((s, i) => s + i.area, 0);
  const floor = A('floor'), wallG = A('wall'), open = p.items.filter(i => i.type === 'open').reduce((s, i) => s + i.area, 0);
  const wallN = Math.max(0, wallG - open);
  const lines = [], num = (k, d) => (q[k] != null && q[k] !== '' ? Number(q[k]) : d);
  const out = { floor, wallG, open, wallN, lines, cost: 0 };
  lines.push(`أرضيات ${fmtArea(floor)} · حيطان صافي ${fmtArea(wallN)} (خصم فتحات ${fmtArea(open)})`);
  const waste = 1 + num('waste', 10) / 100;
  if (num('tw', 0) > 0 && num('th', 0) > 0 && floor > 0) {
    const tile = (num('tw', 0) / 100) * (num('th', 0) / 100); out.tiles = Math.ceil(floor * waste / tile);
    lines.push(`سيراميك: ${out.tiles} قطعة (${floor * waste > 0 ? (floor * waste).toFixed(2) : 0} م² بهالك ${num('waste', 10)}%)`);
  }
  if (wallN > 0 && num('cov', 0) > 0) { out.paint = wallN * num('coats', 2) * waste / num('cov', 10); lines.push(`دهان: ${out.paint.toFixed(1)} لتر لـ ${num('coats', 2)} أوجه`); }
  if (floor > 0 && num('thick', 0) > 0) { out.conc = floor * num('thick', 0) / 100; lines.push(`خرسانة: ${out.conc.toFixed(2)} م³ (بسمك ${num('thick', 0)} سم)`); }
  if (num('price', 0) > 0) { const a = num('priceOn', 0) === 1 ? wallN : floor; out.cost = a * waste * num('price', 0); lines.push(`تكلفة تقريبية: ${money(out.cost)} (${a.toFixed(2)} م² × سعر × هالك)`); }
  return out;
}

async function getProj(id) { return DB.get('projects', id); }
async function render() {
  if (view.name === 'list') return renderList();
  if (view.name === 'proj') return renderProj(await getProj(view.id));
  if (view.name === 'qty') return renderQty(await getProj(view.id));
  if (view.name === 'sketch') return renderSketch(await getProj(view.id));
  if (view.name === 'cmp') return renderCmp(await getProj(view.id));
  if (view.name === 'angle') return renderAngle(await getProj(view.id));
  if (view.name === 'set') return renderSettings();
}
const topbar = (title, back, ...acts) => el('div', { class: 'top' }, back ? el('button', { class: 'ico', onclick: back, 'aria-label': 'رجوع' }, '→') : null, el('h1', {}, title), ...acts);
function shell(...kids) { app.replaceChildren(...kids); }

async function renderList() {
  const ps = (await DB.all('projects')).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  shell(topbar('قياس', null, el('button', { class: 'ico', onclick: () => go({ name: 'set' }), 'aria-label': 'إعدادات' }, '⚙')),
    el('div', { class: 'page' },
      el('button', { class: 'btn', style: 'width:100%;margin-bottom:14px', onclick: newProject }, '＋ مشروع جديد'),
      ps.length ? ps.map(p => el('div', { class: 'card', onclick: () => go({ name: 'proj', id: p.id }), style: 'cursor:pointer' },
        el('div', { class: 'row' }, el('div', { class: 'nm grow', style: 'font-weight:800' }, p.name), el('span', { class: 'chip' }, p.items.length + ' قياس')),
        el('div', { class: 'mut' }, new Date(p.updated || p.created).toLocaleDateString('ar-EG')))) :
        el('div', { class: 'card mut' }, 'مفيش مشاريع لسه. اعمل مشروع (شقة، غرفة…) وابدأ صوّر وقيس. كل حاجة بتتحفظ على موبايلك ومش محتاجة إنترنت.')));
}
async function newProject() {
  const name = prompt('اسم المشروع', 'شقة جديدة'); if (!name) return;
  const p = { id: uid(), name, created: Date.now(), updated: Date.now(), items: [], q: {} };
  await DB.put('projects', p); go({ name: 'proj', id: p.id });
}

async function renderProj(p) {
  if (!p) return go({ name: 'list' });
  const totL = p.items.filter(i => i.type === 'len').reduce((s, i) => s + i.value, 0);
  const q = quantities(p);
  const thumbs = {};
  for (const i of p.items) if (i.photoId && !thumbs[i.photoId]) { const ph = await DB.get('photos', i.photoId); if (ph) thumbs[i.photoId] = URL.createObjectURL(ph.blob); }
  const reload = () => render();
  shell(topbar(p.name, () => go({ name: 'list' }),
    el('button', { class: 'ico', onclick: async () => { const n = prompt('الاسم', p.name); if (n) { p.name = n; await DB.put('projects', p); reload(); } }, 'aria-label': 'تعديل' }, '✎'),
    el('button', { class: 'ico', onclick: async () => { if (confirm('تمسح المشروع؟')) { await DB.del('projects', p.id); go({ name: 'list' }); } }, 'aria-label': 'حذف' }, '🗑')),
    el('div', { class: 'page' },
      el('button', { class: 'btn', style: 'width:100%', onclick: () => { openMeasure(p); } }, '📷 قياس جديد من صورة'),
      el('div', { class: 'row', style: 'margin:10px 0' },
        el('button', { class: 'btn sec grow', onclick: () => go({ name: 'qty', id: p.id }) }, 'الكميات والتكلفة'),
        el('button', { class: 'btn sec grow', onclick: () => go({ name: 'sketch', id: p.id }) }, 'رسم الغرفة'),
        el('button', { class: 'btn sec grow', onclick: () => go({ name: 'angle', id: p.id }) }, 'ميل / زاوية'),
        el('button', { class: 'btn sec grow', onclick: () => go({ name: 'cmp', id: p.id }) }, 'مقارنة بالمخطط')),
      el('div', { class: 'card' },
        el('div', { class: 'row' }, el('div', { class: 'grow' }, el('div', { class: 'mut' }, 'أرضيات'), el('div', { class: 'big-n' }, fmtArea(q.floor))),
          el('div', { class: 'grow' }, el('div', { class: 'mut' }, 'حيطان صافي'), el('div', { class: 'big-n' }, fmtArea(q.wallN)))),
        el('div', { class: 'mut' }, `مجموع الأطوال ${fmtLen(totL)} · خصم الفتحات ${fmtArea(q.open)}`)),
      el('div', { class: 'card' },
        p.items.length ? p.items.map(i => el('div', { class: 'item' },
          i.photoId && thumbs[i.photoId] ? el('img', { class: 'thumb', src: thumbs[i.photoId] }) : el('div', { class: 'thumb' }),
          el('div', { class: 'grow' }, el('div', { class: 'nm' }, i.name), el('div', { class: 'mut' }, typeName(i.type) + (i.note ? ' · ' + i.note : '') + (i.audio ? ' · 🎙' : '')),
            i.audio ? el('audio', { src: i.audio, controls: true, style: 'height:30px;width:100%' }) : null,
            i.type === 'area' ? el('div', { class: 'seg', style: 'margin-top:4px' }, ['floor', 'wall'].map(r => el('button', { class: (i.role || 'floor') === r ? 'on' : '', style: 'min-height:30px', onclick: async () => { i.role = r; await DB.put('projects', p); reload(); } }, r === 'floor' ? 'أرضية' : 'حائط'))) : null),
          el('div', { style: 'text-align:left' }, el('div', { class: 'val' }, i.value != null ? fmtLen(i.value) : i.type === 'angle' ? i.deg.toFixed(1) + '°' : fmtArea(i.area)), i.perim ? el('div', { class: 'mut' }, 'محيط ' + fmtLen(i.perim)) : null),
          el('button', { class: 'ico', onclick: async () => { p.items = p.items.filter(x => x.id !== i.id); await DB.put('projects', p); reload(); }, 'aria-label': 'مسح' }, '✕')))
          : el('div', { class: 'mut' }, 'لسه مفيش قياسات')),
      el('div', { class: 'card' }, el('b', {}, 'تصدير ومشاركة'),
        el('div', { class: 'row', style: 'margin-top:8px' },
          el('button', { class: 'btn sm', onclick: () => exportPdf(p, 'save') }, 'PDF'),
          el('button', { class: 'btn sm', onclick: () => exportPdf(p, 'wa') }, 'PDF على واتساب'),
          el('button', { class: 'btn sm sec', onclick: () => deliver(p.name + '.xls', 'application/vnd.ms-excel', new Blob([xlsOf(p)], { type: 'application/vnd.ms-excel' }), 'save') }, 'إكسل'),
          el('button', { class: 'btn sm sec', onclick: () => deliver(p.name + '.csv', 'text/csv', new Blob([csvOf(p)], { type: 'text/csv' }), 'save') }, 'CSV'),
          el('button', { class: 'btn sm sec', onclick: () => shareSummary(p) }, 'ملخص واتساب'))),
    ));
}
async function exportPdf(p, how) {
  toast('بيجهّز التقرير…');
  try { const b = await pdfFromCanvases(await reportPages(p)); await deliver(p.name + '.pdf', 'application/pdf', b, how); }
  catch (e) { toast('حصل خطأ في التقرير'); }
}
function shareSummary(p) {
  const q = quantities(p);
  const t = `${p.name}\n` + p.items.map(i => `• ${i.name}: ` + (i.value != null ? fmtLen(i.value) : i.type === 'angle' ? i.deg.toFixed(1) + '°' : fmtArea(i.area))).join('\n') + '\n' + q.lines.join('\n') + '\n(قياسات تقريبية من صور)';
  if (window.QNative) QNative.shareText(t, 'com.whatsapp'); else open('https://wa.me/?text=' + encodeURIComponent(t));
}

function field(label, key, q, ph, save) {
  return el('div', { style: 'flex:1;min-width:130px' }, el('label', { class: 'f' }, label),
    el('input', { type: 'text', inputmode: 'decimal', placeholder: ph || '', value: q[key] != null ? q[key] : '', oninput: e => { q[key] = e.target.value; save(); } }));
}
async function renderQty(p) {
  p.q = p.q || {}; const q = p.q; const out = el('div', { class: 'card' });
  const save = async () => { await DB.put('projects', p); fill(); };
  const fill = () => { const r = quantities(p); out.replaceChildren(el('b', {}, 'النتيجة'), ...r.lines.map(l => el('div', { style: 'margin-top:6px' }, l))); };
  const m = mats();
  shell(topbar('الكميات والتكلفة', () => go({ name: 'proj', id: p.id })), el('div', { class: 'page' }, out,
    el('div', { class: 'card' }, el('b', {}, 'نسبة الهالك وسمك الخرسانة'),
      el('div', { class: 'row' }, field('هالك %', 'waste', q, '10', save), field('سمك خرسانة سم', 'thick', q, '10', save))),
    el('div', { class: 'card' }, el('b', {}, 'سيراميك'), el('div', { class: 'row' }, field('عرض البلاطة سم', 'tw', q, '60', save), field('طول البلاطة سم', 'th', q, '60', save))),
    el('div', { class: 'card' }, el('b', {}, 'دهان'), el('div', { class: 'row' }, field('تغطية م² لكل لتر', 'cov', q, '10', save), field('عدد الأوجه', 'coats', q, '2', save))),
    el('div', { class: 'card' }, el('b', {}, 'تكلفة تقريبية'),
      el('div', { class: 'list-sel', style: 'margin:8px 0' }, m.map(x => el('button', { class: 'btn sm sec', onclick: () => { q.price = x.price; q.waste = x.waste; save().then(() => go({ name: 'qty', id: p.id })); } }, `${x.n} ${x.price}`))),
      el('div', { class: 'row' }, field('سعر المتر المربع', 'price', q, '250', save)),
      el('div', { class: 'seg', style: 'margin-top:8px' },
        el('button', { class: (q.priceOn || 0) !== 1 ? 'on' : '', onclick: () => { q.priceOn = 0; save().then(() => go({ name: 'qty', id: p.id })); } }, 'على الأرضيات'),
        el('button', { class: q.priceOn === 1 ? 'on' : '', onclick: () => { q.priceOn = 1; save().then(() => go({ name: 'qty', id: p.id })); } }, 'على الحيطان')))));
  fill();
}

async function renderSettings() {
  const m = mats();
  const sv = () => S.set('mats', m);
  const list = el('div');
  const drawM = () => list.replaceChildren(...m.map((x, i) => el('div', { class: 'row', style: 'margin-bottom:6px' },
    el('input', { type: 'text', value: x.n, style: 'flex:2', oninput: e => { x.n = e.target.value; sv(); } }),
    el('input', { type: 'text', inputmode: 'decimal', value: x.price, style: 'flex:1', placeholder: 'سعر', oninput: e => { x.price = numIn(e.target.value) || 0; sv(); } }),
    el('input', { type: 'text', inputmode: 'decimal', value: x.waste, style: 'flex:1', placeholder: 'هالك%', oninput: e => { x.waste = numIn(e.target.value) || 0; sv(); } }),
    el('button', { class: 'ico', onclick: () => { m.splice(i, 1); sv(); drawM(); } }, '✕'))));
  drawM();
  const rf = el('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
  rf.addEventListener('change', async () => { try { await restoreBackup(rf.files[0]); toast('اتسترجع'); } catch (e) { toast('ملف مش صالح'); } });
  const unitBtns = Object.keys(UNITS).map(u => el('button', { class: settings.unit === u ? 'on' : '', onclick: () => { settings.unit = u; saveSettings(); render(); } }, UNITS[u].label));
  shell(topbar('إعدادات', () => go({ name: 'list' })), el('div', { class: 'page' },
    el('div', { class: 'card' }, el('b', {}, 'الوحدة'), el('div', { class: 'seg', style: 'margin-top:8px' }, unitBtns),
      el('div', { class: 'row', style: 'margin-top:10px' },
        el('button', { class: 'btn sec grow', onclick: () => { settings.night = !settings.night; saveSettings(); render(); } }, settings.night ? '☀ وضع النهار' : '🌙 وضع الليل'),
        el('button', { class: 'btn sec grow', onclick: () => { settings.big = !settings.big; saveSettings(); render(); } }, settings.big ? 'أزرار عادية' : 'أزرار كبيرة'))),
    el('div', { class: 'card' }, el('b', {}, 'مكتبة المواد (سعر المتر وهالك %)'), el('div', { style: 'margin-top:8px' }, list),
      el('button', { class: 'btn sec sm', onclick: () => { m.push({ n: 'مادة جديدة', unit: 'م²', price: 0, waste: 10 }); sv(); drawM(); } }, '＋ مادة')),
    el('div', { class: 'card' }, el('b', {}, 'نسخة احتياطية'),
      el('div', { class: 'row', style: 'margin-top:8px' },
        el('button', { class: 'btn sm', onclick: async () => deliver('qeyas-backup.json', 'application/json', await backupBlob(), 'save') }, 'احفظ نسخة'),
        el('button', { class: 'btn sm sec', onclick: async () => deliver('qeyas-backup.json', 'application/json', await backupBlob(), 'wa') }, 'ابعتها واتساب'),
        el('button', { class: 'btn sm sec', onclick: async () => deliver('qeyas-backup.json', 'application/json', await backupBlob(), 'share') }, 'ابعتها لنفسي'),
        el('button', { class: 'btn sm sec', onclick: () => rf.click() }, 'استرجاع'), rf)),
    el('div', { class: 'card mut' }, 'الدقة: تقريبي، حوالي 2 إلى 5 سم في المتر لو الصورة قدّام الحيطة مباشرة والمرجع على نفس مستوى الحيطة. الميل أو المرجع في مستوى تاني بيزوّد الغلط. للتنفيذ النهائي استخدم متر أو ليزر.')));
}

/* ---------- angle / slope ---------- */
function renderAngle(p) {
  Tilt.start();
  const big = el('div', { class: 'big-n', style: 'font-size:4em;text-align:center' }, '--');
  const hint = el('div', { class: 'mut', style: 'text-align:center' });
  let mode = 'slope', name = '';
  const upd = () => {
    const v = mode === 'slope' ? Tilt.slopeDeg() : Tilt.leanDeg();
    big.textContent = v == null ? '--' : v.toFixed(1) + '°';
    hint.textContent = Tilt.ok ? (mode === 'slope' ? 'حط الموبايل مفرود على السطح (أرضية، سطح، سلم) لقياس الميل عن الأفقي' : 'حط حرف الموبايل الطويل على الحيطة لقياس ميلها عن الرأسي') : 'حساس الميل مش متاح على الجهاز ده';
  };
  const draw = () => {
    shell(topbar('ميل / زاوية', () => { Tilt.subs.delete(upd); go({ name: 'proj', id: p.id }); }),
      el('div', { class: 'page' }, el('div', { class: 'seg' },
        el('button', { class: mode === 'slope' ? 'on' : '', onclick: () => { mode = 'slope'; draw(); } }, 'ميل سطح'),
        el('button', { class: mode === 'lean' ? 'on' : '', onclick: () => { mode = 'lean'; draw(); } }, 'ميل حائط')),
        el('div', { class: 'card', style: 'margin-top:12px' }, big, hint),
        el('input', { type: 'text', placeholder: 'اسم القياس', oninput: e => name = e.target.value }),
        el('button', { class: 'btn', style: 'width:100%;margin-top:10px', onclick: async () => {
          const v = mode === 'slope' ? Tilt.slopeDeg() : Tilt.leanDeg(); if (v == null) return;
          p.items.push({ id: uid(), type: 'angle', name: name || (mode === 'slope' ? 'ميل سطح' : 'ميل حائط'), deg: v, note: 'نسبة ' + (Math.tan(Math.abs(v) * Math.PI / 180) * 100).toFixed(1) + '%', t: Date.now() });
          await DB.put('projects', p); toast('اتحفظ'); } }, 'احفظ القياس')));
    upd();
  };
  Tilt.subs.add(upd); draw();
}

/* ---------- sketch from lengths ---------- */
function renderSketch(p) {
  const lens = p.items.filter(i => i.type === 'len');
  const st = p.sk || (p.sk = { w: '', h: '', turns: [] });
  const cv = el('canvas', { width: 640, height: 520, style: 'width:100%;background:var(--card);border-radius:12px;border:1px solid var(--line)' });
  const info = el('div', { class: 'mut' });
  const parse = () => (st.text || '').split(/[\s,،+]+/).map(numIn).filter(v => v > 0);
  function drawSk() {
    const L = parse().map(v => v * (settings.unit === 'cm' ? 0.01 : settings.unit === 'ft' ? 0.3048 : settings.unit === 'in' ? 0.0254 : 1));
    const g = cv.getContext('2d'); g.clearRect(0, 0, 640, 520);
    if (L.length < 3) { info.textContent = 'اكتب أطوال الأضلاع بالترتيب (3 على الأقل) بالوحدة الحالية. كل ضلع بيلف 90° يمين. للشكل L اكتب الأطوال وحط "ش" قبل الضلع اللي بيلف شمال.'; return; }
    const tk = (st.text || '').split(/[\s,،+]+/).filter(Boolean);
    let x = 0, y = 0, a = 0; const P = [{ x, y }]; const lbl = [];
    tk.forEach(t => { const left = t.startsWith('ش'); const v = numIn(t.replace('ش', '')); if (!(v > 0)) return; const m = v * (settings.unit === 'cm' ? 0.01 : settings.unit === 'ft' ? 0.3048 : settings.unit === 'in' ? 0.0254 : 1); x += Math.cos(a) * m; y += Math.sin(a) * m; P.push({ x, y }); lbl.push(m); a += left ? -Math.PI / 2 : Math.PI / 2; });
    const closeErr = Math.hypot(P[P.length - 1].x, P[P.length - 1].y);
    const xs = P.map(q => q.x), ys = P.map(q => q.y), mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys);
    const k = Math.min(560 / Math.max(mxx - mnx, .01), 420 / Math.max(mxy - mny, .01)); const ox = 40 - mnx * k, oy = 50 - mny * k;
    const S2 = P.map(q => ({ x: q.x * k + ox, y: q.y * k + oy }));
    g.strokeStyle = '#73c3ae'; g.lineWidth = 4; g.fillStyle = '#73c3ae33'; g.beginPath(); S2.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.stroke();
    if (closeErr < 0.05 * Math.max(...lbl)) { g.closePath(); g.fill(); }
    g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillStyle = getComputedStyle(document.body).color;
    lbl.forEach((m, i) => g.fillText(fmtLen(m), (S2[i].x + S2[i + 1].x) / 2, (S2[i].y + S2[i + 1].y) / 2 - 8));
    const closed = closeErr < 0.03 * lbl.reduce((s, v) => s + v, 0);
    info.textContent = closed ? `الشكل مقفول · المساحة ${fmtArea(polyArea(P.slice(0, -1)))} · المحيط ${fmtLen(lbl.reduce((s, v) => s + v, 0))}` : `الشكل مش مقفول (فرق ${fmtLen(closeErr)}). راجع الأطوال.`;
  }
  shell(topbar('رسم الغرفة', () => go({ name: 'proj', id: p.id })), el('div', { class: 'page' },
    el('div', { class: 'card' }, el('label', { class: 'f' }, 'الأطوال بالترتيب (مسافة بين كل رقم)'),
      el('input', { type: 'text', placeholder: 'مثال: 4 3 4 3', value: st.text || '', oninput: e => { st.text = e.target.value; DB.put('projects', p); drawSk(); } }),
      lens.length ? el('div', { class: 'list-sel', style: 'margin-top:8px' }, lens.map(i => el('button', { class: 'btn sm sec', onclick: () => { const v = (i.value * UNITS[settings.unit].f).toFixed(UNITS[settings.unit].d); st.text = ((st.text || '') + ' ' + v).trim(); DB.put('projects', p); go({ name: 'sketch', id: p.id }); } }, '＋ ' + i.name + ' ' + fmtLen(i.value)))) : null),
    cv, info));
  drawSk();
}

/* ---------- drawing vs site ---------- */
function renderCmp(p) {
  const its = p.items.filter(i => i.type !== 'angle');
  const rows = its.map(i => {
    const site = i.value != null ? i.value : i.area, uf = i.value != null ? UNITS[settings.unit].f : (settings.unit === 'cm' ? 10000 : 1);
    const diff = el('div', { class: 'val' });
    const upd = () => { const d = numIn(i.draw); if (d == null) { diff.textContent = ''; return; } const dm = i.value != null ? lenToM(d) : d; const df = site - dm; diff.textContent = (df >= 0 ? '+' : '') + (i.value != null ? fmtLen(df) : fmtArea(df)); diff.style.color = Math.abs(df) / dm > 0.02 ? 'var(--red)' : 'var(--teal)'; };
    upd();
    return el('div', { class: 'item' }, el('div', { class: 'grow' }, el('div', { class: 'nm' }, i.name), el('div', { class: 'mut' }, 'الموقع: ' + (i.value != null ? fmtLen(i.value) : fmtArea(i.area)))),
      el('input', { type: 'text', inputmode: 'decimal', placeholder: i.value != null ? 'المخطط (' + UNITS[settings.unit].label + ')' : 'المخطط (م²)', value: i.draw || '', style: 'width:110px', oninput: e => { i.draw = e.target.value; DB.put('projects', p); upd(); } }), diff);
  });
  shell(topbar('المخطط مقابل الموقع', () => go({ name: 'proj', id: p.id })), el('div', { class: 'page' }, el('div', { class: 'card mut' }, 'اكتب القياس من المخطط قدّام كل قياس. الفرق بيظهر بالأحمر لو أكتر من 2%.'), el('div', { class: 'card' }, rows.length ? rows : el('div', { class: 'mut' }, 'مفيش قياسات'))));
}

applyTheme();
render();
