# -*- coding: utf-8 -*-
"""把新压好的 462 张接进 photos.js(PHOTO_META) 与 era1819.js(分组)"""
import json, io, os

ROOT = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45'
SITE = os.path.join(ROOT, 'handover', 'site')
meta = json.load(open(os.path.join(ROOT, 'tools', 'photo-meta-batch.json'), encoding='utf-8'))
keys = json.load(open(os.path.join(ROOT, 'tools', 'photo-keys-batch.json'), encoding='utf-8'))

# ---------- 1. photos.js：追加宽高 ----------
pj = os.path.join(SITE, 'photos.js')
ps = io.open(pj, encoding='utf-8').read()
marker = '/* 本轮新素材（2026-10-31 二次补充：18 届个人照 + 19 届合照） */'
if marker in ps:
    ps = ps[:ps.index(marker)].rstrip() + '\n'
items = ', '.join('"%s": [%d, %d]' % (k, meta[k][0], meta[k][1]) for k in sorted(meta))
ps = ps.rstrip() + '\n\n' + marker + '\nObject.assign(window.PHOTO_META, {' + items + '});\n'
io.open(pj, 'w', encoding='utf-8').write(ps)
print('photos.js 追加 %d 条宽高' % len(meta))

# ---------- 2. era1819.js：分组 ----------
ej = os.path.join(SITE, 'era1819.js')
es = io.open(ej, encoding='utf-8').read()
head = '/* 18 / 19 届素材清单，由 tools/gen-era-data.py 生成 */\nwindow.ERA1819 = '
d = json.loads(es[es.index('{'):es.rindex('}') + 1])

# 18 届个人照
old18 = d['silly']['18']
new18 = [k for k in keys['e18e'] if k not in old18]
d['silly']['18'] = old18 + new18

# 19 届合照：三个分组，按拍摄/活动分
d['era19']['groups'] = [
    {"id": "e19b", "name": "2019 漫展同行", "tag": "展台 · 应援 · 合影", "photos": keys['e19b']},
    {"id": "e19c", "name": "2019 部门授课", "tag": "每周一次的手把手", "photos": keys['e19c']},
    {"id": "e19d", "name": "2019 动漫之夜", "tag": "舞台那一晚", "photos": keys['e19d']},
]

out = head + json.dumps(d, ensure_ascii=False, indent=1) + ';\n'
io.open(ej, 'w', encoding='utf-8').write(out)
print('era1819.js: 18 届个人照 %d -> %d；19 届合照 %d 张分 %d 组'
      % (len(old18), len(d['silly']['18']),
         sum(len(g['photos']) for g in d['era19']['groups']), len(d['era19']['groups'])))
