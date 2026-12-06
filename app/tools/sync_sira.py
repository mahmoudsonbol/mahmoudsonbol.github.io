#!/usr/bin/env python3
"""يحدّث سلسلة «السيرة النبوية» في app/data.json من قناة تيليجرام qisas_anbiya.

الطريقة: بيقرا صفحات t.me/s/qisas_anbiya (و?before= للصفحات الأقدم)، بيلقط كل بوست
شكله: «السيرة النبوية | الحلقة N: العنوان | الجزء P من Q»، وبيبني منه سلسلة كاملة
مرتبة، وكل جزء بياخد لينك بوسته على تيليجرام.

الاستخدام:  python3 app/tools/sync_sira.py
بعدها: commit + push. مفيش أي تعديل يدوي في data.json محتاج للسلسلة.
"""
import json, re, sys, time, urllib.request, html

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

def collect(pages=12):
    posts, before = {}, None
    for _ in range(pages):
        t = fetch('https://t.me/s/%s%s' % (CH, '?before=%d' % before if before else ''))
        parts = re.split(r'data-post="%s/(\d+)"' % CH, t)
        ids = [int(parts[j]) for j in range(1, len(parts) - 1, 2)]
        if not ids:
            break
        for j in range(1, len(parts) - 1, 2):
            body = re.sub(r'<br\s*/?>', '\n', parts[j + 1])
            body = re.sub(r'<[^>]+>', ' ', body)
            posts[int(parts[j])] = re.sub(r'[ \t]+', ' ', html.unescape(body))
        before = min(ids)
        time.sleep(0.5)
    return posts

def build(posts):
    eps = {}
    for pid, v in sorted(posts.items()):
        m = re.search(r'السيرة النبوية\s*\|\s*الحلقة\s*([0-9٠-٩]+)\s*:?\s*\|?\s*([^|]+)\|\s*الجزء\s*([0-9٠-٩]+)\s*من\s*([0-9٠-٩]+)', v)
        if not m:
            continue
        title = m.group(2).strip().replace('ﷺ', 'صلى الله عليه وسلم')
        e = eps.setdefault(num(m.group(1)), {'n': num(m.group(1)), 'title': title, 'parts': {}})
        e['parts'][num(m.group(3))] = {'n': num(m.group(3)), 'of': num(m.group(4)),
                                       'tg': 'https://t.me/%s/%d' % (CH, pid)}
    return [{'n': k, 'title': eps[k]['title'],
             'parts': [eps[k]['parts'][i] for i in sorted(eps[k]['parts'])]} for k in sorted(eps)]

def main():
    posts = collect()
    episodes = build(posts)
    if not episodes:
        print('مفيش حلقات اتلقطت — اتأكد إن القناة فيها بوستات السيرة')
        return 1
    d = json.load(open(OUT, encoding='utf-8'))
    d['series'] = [s for s in d.get('series', []) if s.get('key') != 'sira']
    d['series'].insert(0, {'key': 'sira', 'name': 'السيرة النبوية', 'order': 0,
                           'source': 'https://t.me/%s' % CH,
                           'note': 'الحلقات من قناة قصص الأنبياء على تيليجرام — كل جزء بيوصلَك على بوسته',
                           'episodes': episodes})
    json.dump(d, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    parts = sum(len(e['parts']) for e in episodes)
    print('اتحدّثت السيرة: %d حلقة · %d جزء' % (len(episodes), parts))
    return 0

if __name__ == '__main__':
    sys.exit(main())
