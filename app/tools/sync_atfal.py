#!/usr/bin/env python3
"""يحدّث قسم «تفسير سور القرآن للأطفال» (D.atfal في halaqat.html) من قناة tafsir_atfal.

بيقرا القناة كلها، ويلقط الصيغتين:
  «تفسير سورة <الاسم> للأطفال | الجزء P»
  «تفسير القرآن للأطفال | الجزء P | سورة <الاسم> | الآيات ...»
  «تفسير سورة <الاسم> للأطفال»  (سورة كاملة في فيديو واحد — من غير رقم جزء)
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
D = re.compile(r'تفسير\s+سورة\s+(.+?)\s+للأطفال\s*[—\-|:]\s*الجزء\s*([0-9٠-٩]+)\s*من\s*([0-9٠-٩]+)')
C = re.compile(r'تفسير\s+سورة\s+([^|\n]+?)\s+للأطفال')
FULL = 'السورة كاملة'

def parse(posts):
    by = collections.OrderedDict()
    for pid in sorted(posts):
        t = posts[pid]
        full = False
        m = A.search(t)
        if m:
            name, lab = m.group(1).strip(), 'الجزء %d' % num(m.group(2))
        else:
            m = D.search(t)
            if m:
                name = m.group(1).strip()
                lab = 'الجزء %d من %d' % (num(m.group(2)), num(m.group(3)))
            else:
                m = B.search(t)
                if m:
                    name, lab = m.group(2).strip(), 'الجزء %d' % num(m.group(1))
                else:
                    m = C.search(t)
                    if not m:
                        continue
                    tail = t[m.end():m.end() + 40]
                    if 'الجزء' in tail:
                        continue
                    name, lab, full = m.group(1).strip(), FULL, True
        part = {'label': lab, 'tg': 'https://t.me/%s/%d' % (CH, pid), 'pid': pid}
        if full:
            part['full'] = True
        by.setdefault(norm(name), {'name': name, 'parts': []})['parts'].append(part)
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


KIDS = 'app/kids-videos.html'
SW = 'app/sw.js'

def pnum(u):
    m = re.search(r'/(\d+)\s*$', str(u or ''))
    return int(m.group(1)) if m else 0

def load_json_var(txt, var):
    s = txt.find('var ' + var)
    if s < 0:
        return None, None, None
    b = txt.find('{', s)
    d = 0
    for i in range(b, len(txt)):
        if txt[i] == '{':
            d += 1
        elif txt[i] == '}':
            d -= 1
            if d == 0:
                return json.loads(txt[b:i + 1]), b, i + 1
    return None, None, None

def sync_man(atfal):
    """يظبط كروت صفحة الأطفال (MAN في kids-videos.html) من D.atfal:
    السورة اللي ليها نسخة كاملة → كارت «سورة X» ياخد لينك النسخة الكاملة،
    وأي كارت قديم مقسوم لنفس السورة يتشال لينكه (بيختفي تلقائيًا).
    مفيش إنشاء كروت جديدة ومفيش حذف."""
    txt = open(KIDS, encoding='utf-8').read()
    man, b, e = load_json_var(txt, 'MAN')
    if man is None:
        return []
    changed = []
    for s_ in atfal:
        vis = [p for p in s_['parts'] if not p.get('hidden') and p.get('tg')]
        if not vis:
            continue
        newest = max(vis, key=lambda p: pnum(p['tg']))
        title = 'سورة ' + s_['name']
        item = next((it for it in man['items'] if it.get('title') == title), None)
        if item is None:
            continue
        if item.get('tg') != newest['tg']:
            item['tg'] = newest['tg']
            changed.append(title)
        for it in man['items']:
            if it is item or not it.get('tg'):
                continue
            if it.get('title', '').startswith(title + ' —'):
                it['tg'] = ''
                it['src'] = ''
                changed.append('اختفى: ' + it['title'])
    if not changed:
        return []
    man['v'] = int(man.get('v') or 0) + 1
    man['updated'] = time.strftime('%Y-%m-%d')
    open(KIDS, 'w', encoding='utf-8').write(
        txt[:b] + json.dumps(man, ensure_ascii=False, separators=(',', ':')) + txt[e:])
    return changed

def bump_sw():
    txt = open(SW, encoding='utf-8').read()
    m = re.search(r"const VERSION = 'v(\d+)';", txt)
    if not m:
        return None
    new = 'v%d' % (int(m.group(1)) + 1)
    open(SW, 'w', encoding='utf-8').write(txt.replace(m.group(0), "const VERSION = '%s';" % new))
    return new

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
        fulls = [p for p in v['parts'] if p.get('full')]
        if not cur:
            if fulls:
                f = max(fulls, key=lambda p: p['pid'])
                parts = [{'label': FULL, 'tg': f['tg'], 'full': True}]
            else:
                parts = [{'label': p['label'], 'tg': p['tg']} for p in v['parts']]
            atfal.append({'name': v['name'], 'parts': parts})
            idx[k] = atfal[-1]
            added_s.append(v['name'])
            added_p += len(parts)
            continue
        # سورة كاملة في فيديو واحد → تبقى الأساسية، وأي أجزاء قديمة تتعلّم مخفية
        if fulls:
            f = max(fulls, key=lambda p: p['pid'])
            cur_full = [p for p in cur['parts'] if p.get('full') and not p.get('hidden')]
            if f['tg'] not in {p['tg'] for p in cur_full}:
                for p in cur['parts']:
                    if not p.get('hidden'):
                        p['hidden'] = True
                cur['parts'].insert(0, {'label': FULL, 'tg': f['tg'], 'full': True})
                upd.append(cur['name'])
            continue
        # مفيش سورة كاملة جاية، والسورة عندها نسخة كاملة شغالة → منضيفش أجزاء قديمة
        if any(p.get('full') and not p.get('hidden') for p in cur['parts']):
            continue
        vis = [p for p in cur['parts'] if not p.get('hidden')]
        tgs = {p.get('tg') for p in cur['parts']}
        newest = max(v['parts'], key=lambda p: p['pid'])
        if len(vis) == 1 and newest['tg'] not in tgs and newest['pid'] >= max(p['pid'] for p in v['parts']) - 0:
            # جزء واحد قديم → نحدّثه لأحدث بوست لنفس السورة
            vis[0]['tg'] = newest['tg']
            upd.append(cur['name'])
            continue
        # حماية: القناة ساعات بتعيد نشر نفس الجزء ببوست جديد (نفس اللابل، لينك مختلف)
        # فبنمنع أي لابل مكرر جوه السورة الواحدة — الأصلي بيفضل والمعروض مايتكررش
        labs = {p.get('label') for p in cur['parts']}
        newps = [p for p in v['parts'] if p['tg'] not in tgs and p['label'] not in labs]
        # إعادة نشر بسلسلة أجزاء مرقّمة («الجزء P من T») أحدث من كل الظاهر → القديم يتخفي والجديد يبقى أساسي
        if newps and all(' من ' in p['label'] for p in newps) and vis and \
                max(pnum(p.get('tg')) for p in vis) < min(p['pid'] for p in newps):
            for p in vis:
                p['hidden'] = True
            upd.append(cur['name'])
        for p in newps:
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
    print('اتكتب halaqat')
    kids = sync_man(atfal)
    if kids:
        print('كروت الأطفال اتظبطت: %d' % len(kids))
        for x in kids[:12]:
            print('  ', x)
    if kids or added_s or added_p or upd:
        v = bump_sw()
        if v:
            print('sw:', v)
    return 0

if __name__ == '__main__':
    sys.exit(main())
