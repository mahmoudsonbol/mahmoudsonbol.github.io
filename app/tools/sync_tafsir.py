#!/usr/bin/env python3
"""يحدّث قسم «التفسير» في halaqat.html (الـD) من قناة تيليجرام tafsir_bilbalady.

بيقرا كل بوستات القناة، بيلقط كل حلقة بشكلها:
  «تفسير سورة <الاسم> | الحلقة N | من الآية A إلى B | الجزء J من القرآن»
  «تفسير سورة <الاسم> | الحلقة N | الآية A | ...»            (حلقة آية واحدة)
وبيعيد بناء مفاتيح السور في const D جوه halaqat.html + قائمة SERIES في hub.html،
مع الحفاظ على أي لينك درايف/يوتيوب موجود قبل كده لنفس الحلقة.

الاستخدام:
  python3 app/tools/sync_tafsir.py --dry-run
  python3 app/tools/sync_tafsir.py
"""
import json, re, sys, time, urllib.request, html, collections

CH = 'tafsir_bilbalady'
HALAQAT = 'app/halaqat.html'
HUB = 'app/hub.html'
AR = '٠١٢٣٤٥٦٧٨٩'

# (اسم السورة, المفتاح, عدد الآيات)
SURAHS = [
 ('الفاتحة','fatiha',7),('البقرة','tafsir',286),('آل عمران','imran',200),('النساء','nisa',176),
 ('المائدة','maida',120),('الأنعام','anam',165),('الأعراف','araf',206),('الأنفال','anfal',75),
 ('التوبة','tawba',129),('يونس','yunus',109),('هود','hud',123),('يوسف','yusuf',111),
 ('الرعد','raad',43),('إبراهيم','ibrahim',52),('الحجر','hijr',99),('النحل','nahl',128),
 ('الإسراء','isra',111),('الكهف','kahf',110),('مريم','maryam',98),('طه','taha',135),
 ('الأنبياء','anbiya',112),('الحج','hajj',78),('المؤمنون','muminun',118),('النور','nur',64),
 ('الفرقان','furqan',77),('الشعراء','shuara',227),('النمل','naml',93),('القصص','qasas',88),
 ('العنكبوت','ankabut',69),('الروم','rum',60),('لقمان','luqman',34),('السجدة','sajda',30),
 ('الأحزاب','ahzab',73),('سبأ','saba',54),('فاطر','fatir',45),('يس','yasin',83),
 ('الصافات','saffat',182),('ص','sad',88),('الزمر','zumar',75),('غافر','ghafir',85),
 ('فصلت','fussilat',54),('الشورى','shura',53),('الزخرف','zukhruf',89),('الدخان','dukhan',59),
 ('الجاثية','jathiya',37),('الأحقاف','ahqaf',35),('محمد','muhammad',38),('الفتح','fath',29),
 ('الحجرات','hujurat',18),('ق','qaf',45),('الذاريات','dhariyat',60),('الطور','tur',49),
 ('النجم','najm',62),('القمر','qamar',55),('الرحمن','rahman',78),('الواقعة','waqia',96),
 ('الحديد','hadid',29),('المجادلة','mujadala',22),('الحشر','hashr',24),('الممتحنة','mumtahana',13),
 ('الصف','saff',14),('الجمعة','jumua',11),('المنافقون','munafiqun',11),('التغابن','taghabun',18),
 ('الطلاق','talaq',12),('التحريم','tahrim',12),('الملك','mulk',30),('القلم','qalam',52),
 ('الحاقة','haqqa',52),('المعارج','maarij',44),('نوح','nuh',28),('الجن','jinn',28),
 ('المزمل','muzammil',20),('المدثر','muddathir',56),('القيامة','qiyama',40),('الإنسان','insan',31),
 ('المرسلات','mursalat',50),('النبأ','naba',40),('النازعات','naziat',46),('عبس','abasa',42),
 ('التكوير','takwir',29),('الانفطار','infitar',19),('المطففين','mutaffifin',36),('الانشقاق','inshiqaq',25),
 ('البروج','buruj',22),('الطارق','tariq',17),('الأعلى','ala',19),('الغاشية','ghashiya',26),
 ('الفجر','fajr',30),('البلد','balad',20),('الشمس','shams',15),('الليل','layl',21),
 ('الضحى','duha',11),('الشرح','sharh',8),('التين','tin',8),('العلق','alaq',19),
 ('القدر','qadr',5),('البينة','bayyina',8),('الزلزلة','zalzala',8),('العاديات','adiyat',11),
 ('القارعة','qaria',11),('التكاثر','takathur',8),('العصر','asr',3),('الهمزة','humaza',9),
 ('الفيل','fil',5),('قريش','quraysh',4),('الماعون','maun',7),('الكوثر','kawthar',3),
 ('الكافرون','kafirun',6),('النصر','nasr',3),('المسد','masad',5),('الإخلاص','ikhlas',4),
 ('الفلق','falaq',5),('الناس','nas',6),
]

def norm(s):
    s = re.sub(r'[\u064B-\u0652\u0670\u0640]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    s = re.sub(r'^سورة\s+', '', s.strip())
    return re.sub(r'\s+', ' ', s).strip()

KEY = {norm(n): (k, c) for n, k, c in SURAHS}

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
    return urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')

def num(s):
    s = ''.join(str(AR.index(c)) if c in AR else c for c in s)
    m = re.search(r'\d+', s)
    return int(m.group()) if m else None

BAD = set()

def collect(max_pages=60):
    posts, before = {}, None
    for _ in range(max_pages):
        t = fetch('https://t.me/s/%s%s' % (CH, '?before=%d' % before if before else ''))
        parts = re.split(r'data-post="%s/(\d+)"' % CH, t)
        ids = [int(parts[j]) for j in range(1, len(parts) - 1, 2)]
        if not ids:
            break
        for j in range(1, len(parts) - 1, 2):
            seg = parts[j + 1]
            b = re.sub(r'<br\s*/?>', '\n', seg)
            b = re.sub(r'<[^>]+>', ' ', b)
            posts[int(parts[j])] = re.sub(r'\s+', ' ', html.unescape(b))
            # الردود وملفات الترجمة (.srt) بتتحط كردود تحت الحلقة وبتشيل نفس نص العنوان،
            # فلازم تتستبعد: اللينك لازم يفضل على بوست الفيديو نفسه.
            if ('tgme_widget_message_reply' in seg or 'tgme_widget_message_document' in seg
                    or '.srt' in seg.lower()):
                BAD.add(int(parts[j]))
        before = min(ids)
        time.sleep(0.35)
        if before <= 1:
            break
    return posts

P1 = re.compile(r'تفسير\s+سورة\s+(.+?)\s*\|\s*الحلقة\s*([0-9٠-٩]+)\s*\|\s*من\s*الآية\s*([0-9٠-٩]+)\s*إلى\s*([0-9٠-٩]+)(?:\s*\|\s*الجزء\s*([0-9٠-٩]+))?')
P2 = re.compile(r'تفسير\s+سورة\s+(.+?)\s*\|\s*الحلقة\s*([0-9٠-٩]+)\s*\|\s*الآية\s*([0-9٠-٩]+)(?:\s*\|\s*الجزء\s*([0-9٠-٩]+))?')

def parse(posts):
    by = collections.OrderedDict()
    for pid in sorted(posts):
        if pid in BAD:
            continue
        t = posts[pid]
        m = P1.search(t)
        if m:
            name, n, a, b, j = m.group(1), num(m.group(2)), num(m.group(3)), num(m.group(4)), num(m.group(5)) if m.group(5) else None
        else:
            m = P2.search(t)
            if not m:
                continue
            name, n, a, b = m.group(1), num(m.group(2)), num(m.group(3)), num(m.group(3))
            j = num(m.group(4)) if m.group(4) else None
        k = KEY.get(norm(name))
        if not k:
            continue
        key = k[0]
        # حماية: القناة أعادت نشر الحجر بتقسيم آيات مختلف (٢١ حلقة) من بوست 997،
        # والنسخة القديمة الكاملة (٣٣ حلقة، 633–668) لسه هي المعروضة.
        # الخلط بينهم بيعمل تداخل في الآيات، فبنستبعد النسخة الجديدة لحد ما تكتمل.
        if key == 'hijr' and pid >= 997:
            continue
        # النور: ح٣–ح١٨ (بوستات 1005–1020) صوتها غلط على القناة (صوت الحجر)
        # وهتتشال وتتعاد ببوستات جديدة، فبنستبعدها لحد ما النسخة الصح تنزل.
        if key == 'nur' and 1005 <= pid <= 1020:
            continue
        e = {'n': n, 'from': a, 'to': b}
        if j:
            e['juz'] = j
        e['tg'] = 'https://t.me/%s/%d' % (CH, pid)
        by.setdefault(key, {})[n] = e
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
                return json.loads(txt[s:k + 1]), s, k + 1
    raise SystemExit('مش لاقي const D في halaqat.html')

def main():
    dry = '--dry-run' in sys.argv
    posts = collect()
    by = parse(posts)
    total = sum(len(v) for v in by.values())
    print('بوستات: %d (اتستبعد %d رد/ملف) · سور: %d · حلقات: %d' % (len(posts), len(BAD), len(by), total))
    order = [k for k in (x[1] for x in SURAHS) if k in by]
    for k in order:
        print('  %-10s %d حلقة' % (k, len(by[k])))
    if dry:
        return 0
    txt = open(HALAQAT, encoding='utf-8').read()
    D, s, e = extract_D(txt)
    merged = 0
    for k in order:
        old = {x['n']: x for x in (D.get(k) or [])}
        arr = []
        for n in sorted(by[k]):
            e2 = dict(by[k][n])
            o = old.get(n)
            if o:
                for f in ('drive_unmarked', 'drive_marked', 'yt', 'dl', 'pdf', 'drive'):
                    if o.get(f) and not e2.get(f):
                        e2[f] = o[f]
                merged += 1
            arr.append(e2)
        # حماية: لو السحب رجّع ناقص (بوستات قديمة مش ظاهرة) منرميش حلقات موجودة أصلاً
        have = set(x['n'] for x in arr)
        for n in sorted(old):
            if n not in have:
                arr.append(old[n])
        arr.sort(key=lambda x: x['n'])
        D[k] = arr
    D['updated'] = time.strftime('%Y-%m-%d')
    i0 = txt.index('const D=')
    txt = txt[:i0] + 'const D=' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + txt[e:]
    open(HALAQAT, 'w', encoding='utf-8').write(txt)
    # قائمة السور في hub
    hub = open(HUB, encoding='utf-8').read()
    names = dict((x[1], x[0]) for x in SURAHS)
    ayahs = dict((x[1], x[2]) for x in SURAHS)
    # من D نفسها مش من سور الدفعة دي — عشان أي سورة ملهاش بوستات جديدة متتشالش من SERIES
    lst = 'var SERIES=[' + ','.join('["%s","تفسير سورة %s",%d]' % (k, names[k], ayahs[k])
                                    for k in names if D.get(k)) + '];'
    hub = re.sub(r'var SERIES=\[.*?\];', lst, hub, count=1, flags=re.S)
    open(HUB, 'w', encoding='utf-8').write(hub)
    nsu = sum(1 for k in names if D.get(k))
    neps = sum(len(D[k]) for k in names if D.get(k))
    print('اتكتب: %d سورة · %d حلقة (اتحفظ درايف/يوتيوب لـ%d حلقة) [السحب الحالي: %d سورة · %d حلقة]' % (nsu, neps, merged, len(order), total))
    return 0

if __name__ == '__main__':
    sys.exit(main())
