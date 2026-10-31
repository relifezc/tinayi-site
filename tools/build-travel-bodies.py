# -*- coding: utf-8 -*-
"""把 tools/travel-src/*.txt 转成 travel-bodies/*.js（window.TRAVEL_BODY[slug] = html）"""
import io, os, re, json, html

ROOT = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45'
SRC = os.path.join(ROOT, 'tools', 'travel-src')
OUT = os.path.join(ROOT, 'handover', 'site', 'travel-bodies')

SLUGS = ['yokohama-1', 'yokohama-2', 'kansai']
EXPECT = {'yokohama-1': 108, 'yokohama-2': 67, 'kansai': 72}


def convert(raw, slug):
    out = []
    used = []
    for line in raw.splitlines():
        t = line.strip()
        if not t:
            continue
        if t.startswith('## '):
            out.append('<h2 class="tp-day">%s</h2>' % html.escape(t[3:].strip()))
        elif t.startswith('!! '):
            n = int(t[3:].strip())
            used.append(n)
            out.append('<figure class="tp-fig"><img src="assets/travel/%s/%03d.jpg" alt="" loading="lazy" decoding="async"></figure>'
                       % (slug, n))
        elif t.startswith('::warn '):
            out.append('<p class="tp-note tp-note--warn">%s</p>' % html.escape(t[7:].strip()))
        elif t.startswith('::'):
            out.append('<p class="tp-note">%s</p>' % html.escape(t[2:].strip()))
        else:
            out.append('<p>%s</p>' % html.escape(t))
    return '\n'.join(out), used


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = {}
    for slug in SLUGS:
        path = os.path.join(SRC, slug + '.txt')
        raw = io.open(path, encoding='utf-8').read()
        body, used = convert(raw, slug)
        missing = [i for i in range(1, EXPECT[slug] + 1) if i not in used]
        dup = [i for i in set(used) if used.count(i) > 1]
        print('%-12s 段落 %d，图片引用 %d，缺号 %s，重号 %s'
              % (slug, body.count('<p>') + body.count('<h2'), len(used), missing or '-', dup or '-'))

        js = ('/* 09 游记正文 · %s（由 tools/build-travel-bodies.py 从 tools/travel-src/%s.txt 生成） */\n'
              '(window.TRAVEL_BODY = window.TRAVEL_BODY || {})[%s] = %s;\n'
              % (slug, slug, json.dumps(slug), json.dumps(body, ensure_ascii=False)))
        io.open(os.path.join(OUT, slug + '.js'), 'w', encoding='utf-8').write(js)
        manifest[slug] = len(used)
    print('总图片引用', sum(manifest.values()))


if __name__ == '__main__':
    main()
