#!/usr/bin/env python3
"""ينقل سلسلة «السيرة النبوية» من app/data.json إلى الجزء الداخلي D في app/halaqat.html.

الاستخدام:  python3 app/tools/sync_seerah.py   (بعد sync_sira.py)
بعدها: commit + push.
"""
import json, re, sys

DATA = 'app/data.json'
HAL = 'app/halaqat.html'

def main():
    d = json.load(open(DATA, encoding='utf-8'))
    sira = next((s for s in d.get('series', []) if s.get('key') == 'sira'), None)
    if not sira:
        print('مفيش سلسلة sira في data.json — شغّل sync_sira.py الأول')
        return 1
    html = open(HAL, encoding='utf-8').read()
    i = html.find('"seerah":[')
    if i < 0:
        print('مفيش "seerah" في halaqat.html')
        return 1
    j = html.index('[', i)
    depth, k = 0, j
    while k < len(html):
        c = html[k]
        if c == '"':
            k += 1
            while html[k] != '"':
                k += 2 if html[k] == '\\' else 1
        elif c == '[':
            depth += 1
        elif c == ']':
            depth -= 1
            if depth == 0:
                break
        k += 1
    new = json.dumps(sira['episodes'], ensure_ascii=False)
    open(HAL, 'w', encoding='utf-8').write(html[:j] + new + html[k+1:])
    print('السيرة في halaqat: %d حلقة · %d جزء' % (len(sira['episodes']), sum(len(e['parts']) for e in sira['episodes'])))
    return 0

if __name__ == '__main__':
    sys.exit(main())
