# -*- coding: utf-8 -*-
"""把两个素材目录里的照片导入 02 个人照片 · 20 届（solo），
   去重 -> 统一缩到长边 1920 + 生成 620 宽缩略图 -> 输出 manifest。"""
import os, subprocess, hashlib, json, sys

SRC_DIRS = [
    r'C:/Users/zhong/Downloads/聚餐与Cosplay活动合集',
    r'C:/Users/zhong/Desktop/素材/3',
]
OUT = r'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/handover/site/assets/photos'
START = 53          # 从 p53 开始排
MAX_EDGE = 1920
THUMB_W = 620

def md5(p):
    h = hashlib.md5()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

def probe(p):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                          '-show_entries', 'stream=width,height', '-of', 'csv=p=0', p],
                         capture_output=True, text=True).stdout.strip()
    try:
        w, h = out.split(',')[:2]
        return int(w), int(h)
    except Exception:
        return 0, 0

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr[-400:])

files, seen, dup = [], set(), 0
for d in SRC_DIRS:
    for name in sorted(os.listdir(d)):
        if not name.lower().endswith(('.jpg', '.jpeg', '.png')):
            continue
        p = os.path.join(d, name)
        if not os.path.isfile(p):
            continue
        m = md5(p)
        if m in seen:
            dup += 1
            continue
        seen.add(m)
        files.append((p, name))

print('去重后 %d 张（跳过重复 %d 张）' % (len(files), dup))

manifest, total = [], 0
for i, (path, name) in enumerate(files):
    key = 'p%02d' % (START + i)
    full = os.path.join(OUT, key + '.jpg')
    thumb = os.path.join(OUT, key + '-t.jpg')
    run(['ffmpeg', '-v', 'error', '-y', '-i', path,
         '-vf', 'scale=%d:%d:force_original_aspect_ratio=decrease' % (MAX_EDGE, MAX_EDGE),
         '-q:v', '3', '-map_metadata', '-1', '-frames:v', '1', full])
    run(['ffmpeg', '-v', 'error', '-y', '-i', full,
         '-vf', 'scale=%d:-2' % THUMB_W, '-q:v', '4', '-frames:v', '1', thumb])
    w, h = probe(full)
    sz = os.path.getsize(full) + os.path.getsize(thumb)
    total += sz
    manifest.append({'key': key, 'src': name, 'w': w, 'h': h, 'bytes': sz})
    print('  %-4s %-46s %4dx%-5d %6.0f KB' % (key, name[:44], w, h, sz / 1024.0))

json.dump(manifest, open(r'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/solo20-manifest.json', 'w'),
          ensure_ascii=False, indent=1)
print('合计 %.1f MB，%d 张' % (total / 1048576.0, len(manifest)))
