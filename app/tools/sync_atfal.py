#!/usr/bin/env python3
"""يحدّث قسم «تفسير سور القرآن للأطفال» (D.atfal في halaqat.html) من قناة tafsir_atfal.

بيقرا القناة كلها، ويلقط الصيغتين:
  «تفسير سورة <الاسم> للأطفال | الجزء P»
  «تفسير القرآن للأطفال | الجزء P | سورة <الاسم> | الآيات ...»
القواعد:
  - سورة مش موجودة → تتضاف بأجزائها.
  - سورة موجودة وفيه جزء جديد (لينكه مش موجود) → يتضاف.
  - سورة عندها جزء واحد قديم، وفيه بوست أحدث بنفس السورة → اللينك يتحدّث للأحدث.
مفيش حذف ومفيش إعادة ترتيب.

الاستخدام: python3 app/tools/sync_atfal.py [--dry-run]
"""
import json, re, sys, time, urllib.request, html, collections

CH = 'tafsir_atfal'
HALAQAT = 'app/halaqat.html'
AR = '٠١٢٣٤٥٦٧٨٩'

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
    return urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')

def num(s):
    s = ''.join(str(AR.index(c)) if c in AR else c for c in s)
    m = re.search(r'\d+', s)
    return int(m.group()) if m else None

def norm(s):
    s = re.sub(r'[\u064B-\u0652\u0670\u0640]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    return re.sub(r'\s+', ' ', s).strip()

def collect(max_pages=40):
    posts, before = {}, None
    for _ in range(max_pages):
        t = fetch('https://t.me/s/%s%s' % (CH, '?before=%d' % before if before else ''))
        parts = re.split(r'data-post="%s/(\d+)"' % CH, t)
        ids = [int(parts[j]) for j in range(1, len(parts) - 1, 2)]
        if not ids:
            break
        for j in range(1, len(parts) - 1, 2):
            b = re.sub(r'<br\s*/?>', '\n', parts[j + 1])
            b = re.sub(r'<[^>]+>', ' ', b)
            posts[int(parts[j])] = re.sub(r'\s+', ' ', html.unescape(b))
        before = min(ids)
        time.sleep(0.35)
        if before <= 1:
            break
    return posts

A = re.compile(r'تفسير\s+سورة\s+(.+?)\s+للأطفال\s*\|\s*الجزء\s*([0-9٠-٩]+)')
B = re.compile(r'تفسير\s+القرآن\s+للأطفال\s*\|\s*الجزء\s*([0-9٠-٩]+)\s*\|\s*سورة\s+(.+?)\s*\|')

def parse(posts):
    by = collections.OrderedDict()
    for pid in sorted(posts):
        t = posts[pid]
        m = A.search(t)
        if m:
            name, lab = m.group(1).strip(), 'الجزء %d' % num(m.group(2))
        else:
            m = B.search(t)
            if not m:
                continue
            name, lab = m.group(2).strip(), 'الجزء %d' % num(m.group(1))
        by.setdefault(norm(name), {'name': name, 'parts': []})['parts'].append(
            {'label': lab, 'tg': 'https://t.me/%s/%d' % (CH, pid), 'pid': pid})
    return by

def extract_D(txt):
    i = txt.index('const D=')
    s = txt.index('{', i)
    d = 0
    str_ = False
    esc = False
    for k in range(s, len(txt)):
        c = txt[k]
        if str_:
            if esc:
                esc = False
            elif c == '\\':
                esc = True
            elif c == '"':
                str_ = False
            continue
        if c == '"':
            str_ = True
        elif c == '{':
            d += 1
        elif c == '}':
            d -= 1
            if d == 0:
                return json.loads(txt[s:k + 1]), i, k + 1
    raise SystemExit('مش لاقي const D')

def main():
    dry = '--dry-run' in sys.argv
    posts = collect()
    ch = parse(posts)
    txt = open(HALAQAT, encoding='utf-8').read()
    D, i0, e = extract_D(txt)
    atfal = D.get('atfal') or []
    idx = {norm(x['name']): x for x in atfal}
    added_s, added_p, upd = [], 0, []
    for k, v in ch.items():
        cur = idx.get(k)
        if not cur:
            atfal.append({'name': v['name'], 'parts': [{'label': p['label'], 'tg': p['tg']} for p in v['parts']]})
            idx[k] = atfal[-1]
            added_s.append(v['name'])
            added_p += len(v['parts'])
            continue
        tgs = {p.get('tg') for p in cur['parts']}
        newest = max(v['parts'], key=lambda p: p['pid'])
        if len(cur['parts']) == 1 and newest['tg'] not in tgs and newest['pid'] >= max(p['pid'] for p in v['parts']) - 0:
            # جزء واحد قديم → نحدّثه لأحدث بوست لنفس السورة
            cur['parts'][0]['tg'] = newest['tg']
            upd.append(cur['name'])
            continue
        # حماية: القناة ساعات بتعيد نشر نفس الجزء ببوست جديد (نفس اللابل، لينك مختلف)
        # فبنمنع أي لابل مكرر جوه السورة الواحدة — الأصلي بيفضل والمعروض مايتكررش
        labs = {p.get('label') for p in cur['parts']}
        for p in v['parts']:
            if p['tg'] not in tgs and p['label'] not in labs:
                cur['parts'].append({'label': p['label'], 'tg': p['tg']})
                labs.add(p['label'])
                added_p += 1
    print('قناة: %d بوست · %d سورة · %d جزء' % (len(posts), len(ch), sum(len(v['parts']) for v in ch.values())))
    print('سور جديدة: %d · أجزاء جديدة: %d · تحديث لينك: %d' % (len(added_s), added_p, len(upd)))
    if added_s:
        print('  جديد:', '، '.join(added_s[:12]))
    if upd:
        print('  اتحدّث:', '، '.join(upd[:12]))
    print('الإجمالي بعد: %d سورة · %d جزء' % (len(atfal), sum(len(x['parts']) for x in atfal)))
    if dry:
        return 0
    D['atfal'] = atfal
    D['updated'] = time.strftime('%Y-%m-%d')
    open(HALAQAT, 'w', encoding='utf-8').write(txt[:i0] + 'const D=' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + txt[e:])
    print('اتكتب')
    return 0

if __name__ == '__main__':
    sys.exit(main())
