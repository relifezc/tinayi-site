# -*- coding: utf-8 -*-
"""
把社团老素材整理成站内可用的照片：
  - CR2（佳能 RAW）直接抽出内嵌的全尺寸 JPEG 预览，不需要 raw 解码器
  - 统一缩到长边 1600（全图）+ 480（缩略图）
  - dHash 感知去重，连拍/重复的自动跳过
  - 输出 photo-meta.json（key -> [w, h]）

用法：
  python tools/build-photos.py <源目录> --prefix e18a --limit 200 --step 5 --out handover/site/assets/photos
"""
import os
import sys
import json
import glob
import subprocess
import argparse

SOF0 = b'\xff\xc0'


def jpeg_from_cr2(path):
    """CR2 里通常有几段 JPEG：最大的那段是 lossless（解不了），
    第二段是 baseline 全尺寸预览，可以直接用。"""
    data = open(path, 'rb').read()
    segs = []
    i = 0
    while True:
        s = data.find(b'\xff\xd8\xff', i)
        if s < 0:
            break
        e = data.find(b'\xff\xd9', s)
        if e < 0:
            break
        segs.append((e + 2 - s, s, e + 2))
        i = s + 2
    segs.sort(reverse=True)
    for n, s, e in segs:
        seg = data[s:e]
        head = seg[:4096]
        # baseline SOF0 = 可以直接解码
        if SOF0 in head:
            return seg
    return None


def run(cmd, stdin_bytes=None):
    p = subprocess.run(cmd, input=stdin_bytes, capture_output=True)
    return p.returncode, p.stdout, p.stderr


def resize(src_bytes, width, quality, out_path):
    """把 JPEG 字节流缩到指定长边，写文件，返回 (w, h)"""
    code, out, err = run([
        'ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-i', 'pipe:0',
        '-vf', "scale='min(%d,iw)':-2" % width, '-q:v', str(quality), out_path
    ], src_bytes)
    if code != 0:
        return None
    code, out, err = run([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out_path
    ])
    if code != 0:
        return None
    try:
        w, h = out.decode().strip().split(',')[:2]
        return int(w), int(h)
    except Exception:
        return None


def dhash(path):
    """64bit dHash：缩成 9x8 灰度，比较相邻像素"""
    code, out, err = run([
        'ffmpeg', '-v', 'error', '-i', path,
        '-vf', 'scale=9:8,format=gray', '-f', 'rawvideo', '-'
    ])
    if code != 0 or len(out) < 72:
        return None
    bits = 0
    for r in range(8):
        for c in range(8):
            bits = (bits << 1) | (1 if out[r * 9 + c] > out[r * 9 + c + 1] else 0)
    return bits


def hamming(a, b):
    return bin(a ^ b).count('1')


def collect(src):
    files = []
    for root, _dirs, names in os.walk(src):
        for n in names:
            ext = os.path.splitext(n)[1].lower()
            if ext in ('.jpg', '.jpeg', '.png', '.cr2'):
                files.append(os.path.join(root, n))
    return sorted(files)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('--prefix', required=True)
    ap.add_argument('--out', default='handover/site/assets/photos')
    ap.add_argument('--step', type=int, default=1, help='每隔 N 张取一张（抽样）')
    ap.add_argument('--limit', type=int, default=0, help='最多处理多少张（0=不限）')
    ap.add_argument('--width', type=int, default=1600)
    ap.add_argument('--dup', type=int, default=6, help='dHash 汉明距离 <= 该值视为重复')
    ap.add_argument('--meta', default='tools/photo-meta.json')
    args = ap.parse_args()

    files = collect(args.src)[::args.step]
    if args.limit:
        files = files[:args.limit]

    os.makedirs(args.out, exist_ok=True)
    print('源文件 %d 个 -> 待处理 %d 个' % (len(collect(args.src)), len(files)))

    hashes = []
    meta = {}
    made = 0
    dups = 0
    fails = 0
    report = []

    for idx, path in enumerate(files, 1):
        ext = os.path.splitext(path)[1].lower()
        if ext == '.cr2':
            blob = jpeg_from_cr2(path)
            if not blob:
                fails += 1
                continue
        else:
            blob = open(path, 'rb').read()

        key = '%s%03d' % (args.prefix, idx)
        full = os.path.join(args.out, key + '.jpg')
        thumb = os.path.join(args.out, key + '-t.jpg')

        size = resize(blob, args.width, 4, full)
        if not size:
            fails += 1
            continue

        h = dhash(full)
        if h is not None:
            if any(hamming(h, x) <= args.dup for x in hashes):
                dups += 1
                os.remove(full)
                continue
            hashes.append(h)

        resize(blob, 480, 5, thumb)
        meta[key] = [size[0], size[1]]
        made += 1
        report.append({'key': key, 'src': path, 'w': size[0], 'h': size[1]})

        if idx % 20 == 0:
            print('  ..%d/%d  生成 %d  重复 %d  失败 %d' % (idx, len(files), made, dups, fails), flush=True)

    old = {}
    if os.path.exists(args.meta):
        try:
            old = json.load(open(args.meta, encoding='utf-8'))
        except Exception:
            old = {}
    old.update(meta)
    json.dump(old, open(args.meta, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    print('完成：生成 %d，重复跳过 %d，失败 %d' % (made, dups, fails))
    json.dump(report, open('tools/photo-report-%s.json' % args.prefix, 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
