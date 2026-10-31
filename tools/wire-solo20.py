# -*- coding: utf-8 -*-
"""把 tools/solo20-manifest.json 里的新照片接进 photos.js 的 solo 列表与 PHOTO_META"""
import json, io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PJ = os.path.join(ROOT, 'handover', 'site', 'photos.js')
man = json.load(open(os.path.join(ROOT, 'tools', 'solo20-manifest.json'), encoding='utf-8'))
keys = [m['key'] for m in man]

src = io.open(PJ, encoding='utf-8').read()

# 1) solo 数组
old = "  solo: ['p02', 'p16', 'p17', 'p24', 'p26', 'p27', 'p30', 'p31'],"
assert old in src, 'solo 行没找到'
new_arr = "  solo: ['p02', 'p16', 'p17', 'p24', 'p26', 'p27', 'p30', 'p31',\n" + \
          "".join("         " for _ in [0])  # placeholder
lines = []
CHUNK = 10
for i in range(0, len(keys), CHUNK):
    seg = ", ".join("'%s'" % k for k in keys[i:i + CHUNK])
    lines.append("         " + seg + ",")
body = "  solo: ['p02', 'p16', 'p17', 'p24', 'p26', 'p27', 'p30', 'p31',\n" + "\n".join(lines).rstrip(',') + "],"
src = src.replace(old, body, 1)

# 2) PHOTO_META（追加到文件末尾，Object.assign 合并）
meta = {m['key']: [m['w'], m['h']] for m in man}
tail = "\n\n/* 20 届聚餐与 Cosplay 活动补充（2026-10-30 加，tools/add-solo20.py 生成） */\n" \
       "Object.assign(window.PHOTO_META, " + json.dumps(meta, ensure_ascii=False, separators=(',', ':')) + ");\n"
if 'p123' not in src:
    src = src.rstrip('\n') + tail

io.open(PJ, 'w', encoding='utf-8', newline='\n').write(src)
print('solo 总数 ->', 8 + len(keys))
print('写入完成', PJ)
