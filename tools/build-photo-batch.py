# -*- coding: utf-8 -*-
"""
批量把素材目录压成站内照片（全图长边 1600 + 缩略图 480），
md5 精确去重（跨目录、跨文件夹一起算），输出 key -> [w,h] 的 meta。

用法：
  python tools/build-photo-batch.py
"""
import os, sys, json, hashlib, subprocess, time

OUT = os.path.join('handover', 'site', 'assets', 'photos')
META_OUT = 'tools/photo-meta-batch.json'

EXTS = ('.jpg', '.jpeg', '.png', '.bmp', '.webp', '.gif')

# (前缀, [源目录], 起始编号)
JOBS = [
    ('e18e', [r'D:\BaiduNetdiskDownload\社团\宅舞练习',
              r'D:\BaiduNetdiskDownload\社团\相关文件\18龙马招新'], 1),
    ('e19c', [r'D:\BaiduNetdiskDownload\社团\天翼\部门授课'], 1),
    ('e19b', [r'D:\BaiduNetdiskDownload\社团\天翼\漫展'], 1),
    ('e19d', [r'D:\BaiduNetdiskDownload\社团\天翼\动漫之夜'], 1),
]


def md5(path):
    h = hashlib.md5()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def collect(dirs):
    files = []
    for d in dirs:
        if not os.path.isdir(d):
            print('!! 目录不存在', d, flush=True)
            continue
        for root, _dirs, names in os.walk(d):
            for n in sorted(names):
                if os.path.splitext(n)[1].lower() in EXTS:
                    files.append(os.path.join(root, n))
    return sorted(files)


def resize(src, width, quality, dst):
    p = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src,
                        '-vf', "scale='min(%d,iw)':-2" % width,
                        '-q:v', str(quality), '-map_metadata', '-1', dst],
                       capture_output=True)
    if p.returncode != 0:
        return None
    q = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                        '-show_entries', 'stream=width,height', '-of', 'csv=p=0', dst],
                       capture_output=True)
    try:
        w, h = q.stdout.decode().strip().split(',')[:2]
        return int(w), int(h)
    except Exception:
        return None


def main():
    os.makedirs(OUT, exist_ok=True)
    seen = set()
    meta = {}
    report = {}
    t0 = time.time()
    total_made = total_dup = total_fail = 0

    for prefix, dirs, start in JOBS:
        files = collect(dirs)
        print('\n=== %s  源 %d 张  (%s)' % (prefix, len(files), ' + '.join(dirs)), flush=True)
        made = dup = fail = 0
        n = start
        keys = []
        for i, path in enumerate(files, 1):
            dig = md5(path)
            if dig in seen:
                dup += 1
                continue
            seen.add(dig)

            key = '%s%03d' % (prefix, n)
            full = os.path.join(OUT, key + '.jpg')
            thumb = os.path.join(OUT, key + '-t.jpg')
            size = resize(path, 1600, 4, full)
            if not size:
                fail += 1
                continue
            if not resize(path, 480, 5, thumb):
                os.remove(full)
                fail += 1
                continue

            meta[key] = [size[0], size[1]]
            keys.append(key)
            n += 1
            made += 1
            if i % 25 == 0:
                print('  ..%d/%d 生成 %d 重复 %d 失败 %d' % (i, len(files), made, dup, fail), flush=True)

        report[prefix] = keys
        total_made += made
        total_dup += dup
        total_fail += fail
        print('  -> %s 生成 %d，重复 %d，失败 %d' % (prefix, made, dup, fail), flush=True)

    json.dump(meta, open(META_OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(report, open('tools/photo-keys-batch.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    sz = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)
             if f.startswith(tuple(j[0] for j in JOBS)))
    print('\n合计：生成 %d，重复 %d，失败 %d，占用 %.1f MB，用时 %.0fs'
          % (total_made, total_dup, total_fail, sz / 1048576.0, time.time() - t0))


if __name__ == '__main__':
    main()
