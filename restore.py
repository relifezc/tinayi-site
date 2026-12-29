# -*- coding: utf-8 -*-
"""把 tinayi-full-2026-12-29.zip.partNN 拼回完整 zip 并解压到当前目录。

用法：python restore.py
"""
import glob, os, zipfile

BASE = 'tinayi-full-2026-12-29.zip'
parts = sorted(glob.glob(BASE + '.part*'))
if not parts:
    raise SystemExit('当前目录没有找到 ' + BASE + '.part*')
out = BASE
with open(out, 'wb') as w:
    for p in parts:
        print('拼接', p)
        with open(p, 'rb') as r:
            while True:
                c = r.read(1 << 20)
                if not c:
                    break
                w.write(c)
with zipfile.ZipFile(out) as z:
    print('解压', len(z.namelist()), '个文件')
    z.extractall('.')
print('完成。交接说明见 HANDOVER.md')
