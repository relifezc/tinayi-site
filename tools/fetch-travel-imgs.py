# -*- coding: utf-8 -*-
"""下载三篇游记里的 imgur 图片（走本机代理），压到长边 1280 存进 assets/travel/<slug>/"""
import os, sys, time, subprocess, urllib.request

ROOT = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45'
OUT_BASE = os.path.join(ROOT, 'handover', 'site', 'assets', 'travel')
PROXY = 'http://127.0.0.1:10809'

YOKO1 = """WXSSigq LAlSi0Z wUIBGUN Aja2EY7 i0m4xNg 7Z6v5wK 9ORBpwh FQkvLuR wBl0Hlz qjf5cDF
aAFN4Fz RyLOSEC eVtWMCX OPWAMKm TTVctdM Eg9nISU Zq8wheu KmX57us abUSH9Q JASlmTQ
di4YC39 XXL3NIo Ojat6pu pkMq5qB 22j5jrn czzas69 sIGttIy CY3qNPP 5XcEC73 8Vx1tce
0sWLfAn 10iYLCC 8elb7bG 7v0oDGk K9l8qAw FVARzAv 2t2GmGq ve0lKDE IlNHVdR PUWtkyM
gKy8e7u kM39LYn PVgq7sG oxgTyIV j3je57o MBnxIJc GgqezlH 5xeas79 nGIZ2jB QYpwgd9
VnCT7c7 4tDZmoj lE2J1sD UkPYKtz tc9aitE ZKrYmz2 cjq9K63 odFCG8m SfMZjui YKFKrvR
o0jkWhY yl8FiPL YTDNEU1 vYERduS BZ1xI72 ir6J7OJ gczdUkM RioMYwr 4x4eWTS DhyOp0P
044JBGe R4PkCu6 XkCRDdX 7G0vGUX jJLdBxc ModJQsg XV9m9K9 jeQeubE vDejZof ui4jLGc
Fh0Zja6 ra4nIX2 EMApnOj 0ovQ3pY a28Q9GA KoRnxcm 3E2vnul YsxZsTd QVf9yDu PAe9WQo
Xak04t7 qhXx61T doT9aiA MYemrSo sS63r9Q APM8lFC pz0PVHH o6j5bUx Ln5MEc1 kH098Wm
ZUgLtIE ppKbE89 jZxUpBM 2cdun65 ZUZgUUb HZrmgoe 9eWTFah OIECRGN"""

YOKO2 = """bb92AmQ gInUiDO sWYTSe1 MBXjFZt L7vzhMg EpbKNjD ZyivRnp 8OnwRxB R9mQYB2 GgT9qwx
1I6i4YK JQcf3PR zFQb8Zh JqEHwNF 4Jmkn0n An2vZCX wB8zuge M07uI9s cL1zwKy 5cGoRHq
Baw4uUD UJwkioa u4XFWgh fXY2Upc pFVGsGR ICableO V3cbmAy a01Rmgg hnBANah 7lJMTPu
6OeZV4q QRwkjaK Lw6YW16 56qabLF MGWBjkY m1mJpPJ w9VlxDp Zn51Y6i bf58OwP cXiNqxX
1jzmlpn KaNqr6m iufvGhQ wX0TTDZ dNnQyvD eljB5kf VMhW4kE 8nF8ZDU V4HbnYt PNAbmvo
JI5Zval SP1zpge RlER8y9 ZcbAYGe ES5BuSq AtA65t2 QNXDjBG TelYEAc kr9BFnr jh6f98V
vPGfiIq dY9AT2u 74YYuJX EFK12xA Ayxk8gc YyYXe17 uujboe8"""

KANSAI = """OYj81M8 LjHVVWx CgIEn1b zysZhQZ Bn6E6lM tj05w8U YS7TqYf 4vgkW5C DzYjDZl dYj6XP3
6LkVQbJ QAGpyLe TENTS74 JBdd4Cx r3VUC6m 4rLMIVL ugLZCcv JOTzqBr rsC5nMx gzWpACI
sM9Flfh 5r77cvM hpZyNce gIawVg6 eY3oWVd c8rBGt8 p9jdoTM 7k3tBNx 5u0xD4k zBB2vSS
frwYY6W vAu7Ekc BRQq83x dMpi4Uf LJLkv9e 2qHaOO7 B1pRv8X dWAFQ8r uIn2AnN jrOLrug
ocQXKv0 ZYIqoqd k6EtNwy 11QCcuf 0PA4Lfl WYYoYqk VbesXjK I0eRqVD ocI8p4t KENPSH6
q3lMeas rz77eR8 XJPbSCS nif0MDq oB9OnWc 6bnNsOr p6oMBTC zzsUoZz Oy30BGg jRJSc81
8VKSDa2 q0BBWYB sUdaP5z r3QfNru 19o8x6t V6lfEBe 907JuaL 2FRL52s oBD1kxC l0Bfkkh
WKpmxDz CtaP3TV"""

SETS = [('yokohama-1', YOKO1), ('yokohama-2', YOKO2), ('kansai', KANSAI)]

opener = urllib.request.build_opener(
    urllib.request.ProxyHandler({'http': PROXY, 'https': PROXY}))
opener.addheaders = [('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')]


def fetch(url, tries=4):
    last = b''
    for i in range(tries):
        try:
            r = opener.open(url, timeout=60)
            return r.read()
        except Exception as e:
            last = e
            time.sleep(1.2 * (i + 1))
    # 最后兜底：读到哪算哪
    try:
        r = opener.open(url, timeout=60)
        buf = b''
        while True:
            chunk = r.read(65536)
            if not chunk:
                break
            buf += chunk
        return buf
    except Exception:
        print('   !! 失败', url, last)
        return None


def shrink(blob, path, width=1280):
    p = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-i', 'pipe:0',
                        '-vf', "scale='min(%d,iw)':-2" % width, '-q:v', '4',
                        '-map_metadata', '-1', path], input=blob, capture_output=True)
    return p.returncode == 0


def main():
    for slug, block in SETS:
        ids = block.split()
        out = os.path.join(OUT_BASE, slug)
        os.makedirs(out, exist_ok=True)
        print('=== %s  %d 张' % (slug, len(ids)), flush=True)
        ok = fail = 0
        t0 = time.time()
        for i, img_id in enumerate(ids, 1):
            path = os.path.join(out, '%03d.jpg' % i)
            if os.path.exists(path) and os.path.getsize(path) > 5000:
                ok += 1
                continue
            blob = fetch('https://i.imgur.com/%s.jpeg' % img_id)
            if not blob:
                blob = fetch('https://i.imgur.com/%s.jpg' % img_id)
            if not blob or len(blob) < 3000:
                fail += 1
                print('   %03d %s 下载失败' % (i, img_id), flush=True)
                continue
            if not shrink(blob, path):
                fail += 1
                print('   %03d %s 转码失败' % (i, img_id), flush=True)
                continue
            ok += 1
            if i % 10 == 0:
                print('   %d/%d  ok=%d fail=%d  %.0fs' % (i, len(ids), ok, fail, time.time() - t0), flush=True)
        print('  -> %s: 成功 %d，失败 %d，用时 %.0fs' % (slug, ok, fail, time.time() - t0), flush=True)


if __name__ == '__main__':
    main()
