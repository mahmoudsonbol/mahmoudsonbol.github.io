#!/usr/bin/env python3
"""يبني قسم «قصص الأنبياء» كامل في app/data.json من قناة تيليجرام qisas_anbiya.

بيقرا كل صفحات t.me/s/qisas_anbiya (بـ?before= للأقدم)، بيلقط كل بوست شكله:
  «قصة <اسم> [عليه السلام] [(رقم)] | [عنوان] | الجزء P من Q»   (الشكل الجديد)
  «قصة <اسم> | الحلقة N - الجزء P»                              (الشكل القديم)
وبيبني لكل نبي حلقاته وأجزاءه، وكل جزء بياخد لينك بوسته على تيليجرام (tg).
الأجزاء اللي عندها يوتيوب أو لينك تحميل في الداتا القديمة بتتحفظ زي ما هي (yt / dl).

الاستخدام:
  python3 app/tools/sync_qisas.py            # يحدّث app/data.json
  python3 app/tools/sync_qisas.py --dry-run  # يطبع الملخص بس من غير كتابة
"""
import json, re, sys, time, urllib.request, html, collections

CH = 'qisas_anbiya'
OUT = 'app/data.json'
AR = '٠١٢٣٤٥٦٧٨٩'

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
    return urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')

def num(s):
    s = ''.join(str(AR.index(c)) if c in AR else c for c in s)
    m = re.search(r'\d+', s)
    return int(m.group()) if m else None

def collect(max_pages=60):
    posts, before = {}, None
    for _ in range(max_pages):
        t = fetch('https://t.me/s/%s%s' % (CH, '?before=%d' % before if before else ''))
        parts = re.split(r'data-post="%s/(\d+)"' % CH, t)
        ids = [int(parts[j]) for j in range(1, len(parts) - 1, 2)]
        if not ids:
            break
        for j in range(1, len(parts) - 1, 2):
            body = re.sub(r'<br\s*/?>', '\n', parts[j + 1])
            body = re.sub(r'<[^>]+>', ' ', body)
            posts[int(parts[j])] = re.sub(r'\s+', ' ', html.unescape(body))
        before = min(ids)
        time.sleep(0.4)
        if before <= 1:
            break
    return posts

def clean_name(s):
    s = re.sub(r'\s*[\(（]\s*[0-9٠-٩]+\s*[\)）]\s*$', '', s.strip())
    s = re.sub(r'\s*(عليهم|عليهما|عليه|عليها)\s*السلام\s*', ' ', s).strip()
    s = re.sub(r'\s+', ' ', s)
    return s

def parse(posts):
    """يرجّع list من الأجزاء: {pid, name, label, title, part, of, pdf}"""
    rows = []
    for pid in sorted(posts):
        t = posts[pid]
        if 'السيرة النبوية' in t and 'الحلقة' in t:
            continue
        mp = re.search(r'الجزء\s*([0-9٠-٩]+)\s*(?:من\s*([0-9٠-٩]+))?', t)
        if not mp:
            continue
        i = t.find('قصة ')
        if i < 0 or i > mp.start():
            continue
        seg = t[i + 4:mp.start()]
        seg = re.sub(r'^.*?(?:قصة)\s*', '', seg)
        head = seg.split('|')[0].strip()
        title = ''
        bits = [b.strip() for b in seg.split('|')[1:]]
        bits = [b for b in bits if b and not re.match(r'^الحلقة\s*[0-9٠-٩]+\s*-?\s*$', b)]
        if bits:
            title = bits[0]
        mh = re.search(r'الحلقة\s*([0-9٠-٩]+)', seg)
        ml = re.search(r'[\(（]\s*([0-9٠-٩]+)\s*[\)）]', head)
        label = ('h%s' % num(mh.group(1))) if mh else ('p%s' % num(ml.group(1)) if ml else '')
        name = clean_name(head).replace('ﷺ', 'صلى الله عليه وسلم')
        if not name:
            continue
        title = re.sub(r'ﷺ', 'صلى الله عليه وسلم', title)
        rows.append({'pid': pid, 'name': name, 'label': label, 'title': title,
                     'part': num(mp.group(1)), 'of': num(mp.group(2)) if mp.group(2) else None,
                     'pdf': ('.pdf' in t) or ('PDF' in t)})
    return rows

def group(rows):
    """يجمع الأجزاء لكل نبي، ويقسّمها حلقات: تغيّر اللابل، أو رجوع رقم الجزء لـ1، أو رقم أقل."""
    by = collections.OrderedDict()
    for r in rows:
        by.setdefault(r['name'], []).append(r)
    out = []
    for name, rs in by.items():
        rs.sort(key=lambda r: r['pid'])
        # بوستات PDF = «القصة كاملة» لكل نبي، مش جزء من الأجزاء
        pdfrow = next((r for r in sorted(rs, key=lambda r: r['pid']) if r['pdf']), None)
        keep = [r for r in sorted(rs, key=lambda r: r['pid']) if not r['pdf']]
        eps, cur = [], None
        prev = 0
        for r in keep:
            newep = (cur is None or r['part'] <= prev or (r['label'] and cur['label'] and r['label'] != cur['label']))
            if newep:
                cur = {'label': r['label'], 'title': r['title'], 'parts': []}
                eps.append(cur)
                prev = 0
            if r['title'] and not cur['title']:
                cur['title'] = r['title']
            cur['parts'].append(r)
            prev = max(prev, r['part'])
        for e in eps:
            e['parts'].sort(key=lambda r: r['part'])
        out.append((name, eps, pdfrow))
    return out

def main():
    dry = '--dry-run' in sys.argv
    posts = collect()
    rows = parse(posts)
    grouped = group(rows)
    total_parts = sum(len(e['parts']) for _, eps, _ in grouped for e in eps)
    n_pdf = sum(1 for _, _, pdf in grouped if pdf)
    print('بوستات: %d · أجزاء: %d · أسماء: %d · PDF قصة كاملة: %d' % (len(posts), total_parts, len(grouped), n_pdf))
    for name, eps, pdf in grouped:
        print('  %-30s حلقات=%-2d أجزاء=%-3d%s' % (name, len(eps), sum(len(e['parts']) for e in eps), '  +PDF' if pdf else ''))
    if dry:
        return 0
    d = json.load(open(OUT, encoding='utf-8'))
    # خريطة الأجزاء القديمة: (رقم الحلقة العام من اسم الملف epNN_pP, رقم الجزء) -> yt / dl
    old = {}
    for p in d.get('prophets', []):
        for e in p['episodes']:
            for pt in e['parts']:
                m = re.search(r'ep(\d+)_p(\d+)\.mp4', pt.get('dl', '') or '')
                if m:
                    old[(int(m.group(1)), int(m.group(2)))] = pt
    # حقول بتتحفظ من الداتا الحالية: pdf القصة، تاريخ الإضافة، وأي yt/dl مربوط بالجزء نفسه
    oldP = {p['name']: p for p in d.get('prophets', [])}
    oldPdf = {n: p['pdf'] for n, p in oldP.items() if p.get('pdf')}
    oldAdded = {n: p['added'] for n, p in oldP.items() if p.get('added')}
    oldParts = {}
    for n, p in oldP.items():
        for ei, e in enumerate(p['episodes']):
            for pt in e['parts']:
                oldParts[(n, ei, pt['n'])] = pt
    prophets = []
    for i, (name, eps, pdfrow) in enumerate(grouped):
        P = {'order': i + 1, 'name': name, 'episodes': []}
        if name in oldPdf:
            P['pdf'] = oldPdf[name]
        elif pdfrow:
            P['pdf'] = {'tg': 'https://t.me/%s/%d' % (CH, pdfrow['pid'])}
        if name in oldAdded:
            P['added'] = oldAdded[name]
        for j, e in enumerate(eps):
            parts = []
            for r in e['parts']:
                pt = {'n': r['part']}
                if r['of']:
                    pt['of'] = r['of']
                else:
                    pt['of'] = len(e['parts'])
                o = None
                if r['label'].startswith('h'):
                    o = old.get((int(r['label'][1:]), r['part']))
                if not o:
                    o = oldParts.get((name, j, r['part']))
                if o:
                    for k in ('yt', 'dl', 'of'):
                        if o.get(k) and not pt.get(k):
                            pt[k] = o[k]
                pt['tg'] = 'https://t.me/%s/%d' % (CH, r['pid'])
                parts.append(pt)
            P['episodes'].append({'n': j + 1, 'title': e['title'] or '', 'parts': parts})
        prophets.append(P)
    # نبي موجود في الداتا ومالوش أي بوست على القناة (قصص نزلت على يوتيوب بس) — يتحفظ زي ما هو
    have = {x['name'] for x in prophets}
    for nm, oldp in oldP.items():
        if nm in have:
            continue
        parts = [pt for e in oldp['episodes'] for pt in e['parts']]
        if parts and all(pt.get('yt') and not pt.get('tg') for pt in parts):
            keep = json.loads(json.dumps(oldp))
            keep['order'] = len(prophets) + 1
            prophets.append(keep)
    d['prophets'] = prophets
    json.dump(d, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('اتكتب: %d نبي · %d جزء · %d PDF' % (len(prophets), total_parts, sum(1 for p in prophets if p.get('pdf'))))
    return 0

if __name__ == '__main__':
    sys.exit(main())
