# -*- coding: utf-8 -*-
"""把 19 届的原始文档整理成站内可读条目：
   1. 原件复制到 handover/site/assets/docs/19/（重命名成 ascii，避免中文 URL）
   2. 提取正文段落（doc 走 UTF-16 启发式，docx 走 python-docx）
   3. 输出 tools/docs19.json，直接拼进 docs.js 的 SITE_DOCS
"""
import os
import re
import json
import shutil
import datetime

ROOT = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45'
SITE = os.path.join(ROOT, 'handover', 'site')
OUTDIR = os.path.join(SITE, 'assets', 'docs', '19')
META = os.path.join(ROOT, 'tools', 'docs19.json')

SRC_MAIN = r'D:\BaiduNetdiskDownload\社团\天翼\19迎新相关资料\迎新晚会'
SRC_MORE = r'D:\BaiduNetdiskDownload\社团\天翼\其他企划及抄作业材料'

DOC_EXT = ('.doc', '.docx', '.xls', '.xlsx', '.wps', '.ppt', '.pptx')

CJK = r'\u4e00-\u9fa5'


def _keep(ch):
    o = ord(ch)
    if 0x4e00 <= o <= 0x9fa5:      # 汉字
        return True
    if 0x3000 <= o <= 0x303f:      # 中文标点
        return True
    if 0xff01 <= o <= 0xff5e:      # 全角字符
        return True
    if ch.isascii() and (ch.isalnum() or ch in ' -.,:;!?()[]/&%#@\'"'):
        return True
    if ch in '—…·':
        return True
    return False


def doc_text(path):
    """老式 .doc：WordDocument 流里正文多为 UTF-16LE，逐字符扫可读片段"""
    data = open(path, 'rb').read()
    text = data.decode('utf-16-le', errors='ignore')
    out = []
    buf = []

    def flush():
        s = ''.join(buf).strip()
        buf.clear()
        if len(s) < 8:
            return
        if not any(0x4e00 <= ord(c) <= 0x9fa5 for c in s):
            return
        if s.isdigit() or all(c in '0123456789 .-' for c in s):
            return
        out.append(s)

    for ch in text:
        if _keep(ch):
            buf.append(ch)
        else:
            flush()
    flush()
    return out


def docx_text(path):
    try:
        import docx  # python-docx
    except Exception:
        return []
    try:
        d = docx.Document(path)
    except Exception:
        return []
    out = []
    for p in d.paragraphs:
        t = (p.text or '').strip()
        if t and len(t) >= 2:
            out.append(re.sub(r'\s+', ' ', t))
    for tb in d.tables:
        for row in tb.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if len(cells) >= 2:
                out.append(' / '.join(cells))
    return out


def pptx_text(path):
    """幻灯片文字：直接读 zip 里的 slide xml，取 <a:t> 文本"""
    import zipfile
    out = []
    try:
        z = zipfile.ZipFile(path)
    except Exception:
        return out
    names = sorted([n for n in z.namelist() if re.match(r'ppt/slides/slide\d+\.xml$', n)],
                   key=lambda x: int(re.search(r'(\d+)', x).group(1)))
    for n in names[:40]:
        try:
            xml = z.read(n).decode('utf-8', errors='ignore')
        except Exception:
            continue
        parts = re.findall(r'<a:t>(.*?)</a:t>', xml, re.S)
        line = ' '.join(x.strip() for x in parts if x.strip())
        if line:
            out.append(line[:120])
    return out


def clean_title(name):
    t = os.path.splitext(name)[0]
    t = re.sub(r'\(\d+\)', '', t)
    t = re.sub(r'（\d+）', '', t)
    t = t.replace('天翼动漫社', '').replace('安徽职业技术学院', '')
    t = t.strip(' -_·、')
    if len(t) < 3:
        t = os.path.splitext(name)[0]
    return t


def guess_kind(name):
    n = name.lower()
    if '总结' in n:
        return '总结书'
    if '策划' in n:
        return '策划书'
    if '报名' in n or '选送' in n or '表' in n:
        return '表格'
    if '规则' in n:
        return '规则'
    if '邀请' in n:
        return '邀请函'
    if '简介' in n:
        return '简介'
    if n.endswith(('.xls', '.xlsx')):
        return '表格'
    if n.endswith(('.ppt', '.pptx')):
        return '演示稿'
    return '材料'


def main():
    os.makedirs(OUTDIR, exist_ok=True)
    items = []

    sources = []
    for root, _d, files in os.walk(SRC_MAIN):
        for f in files:
            if f.lower().endswith(DOC_EXT):
                sources.append(os.path.join(root, f))
    for f in sorted(os.listdir(SRC_MORE)):
        p = os.path.join(SRC_MORE, f)
        if os.path.isfile(p) and f.lower().endswith(DOC_EXT):
            sources.append(p)

    print('待整理文档', len(sources), '份')

    for idx, path in enumerate(sources, 1):
        name = os.path.basename(path)
        ext = os.path.splitext(name)[1].lower()
        dest_name = 'd19%02d%s' % (idx, ext)
        dest = os.path.join(OUTDIR, dest_name)
        size_bytes = os.path.getsize(path)
        too_big = size_bytes > 40 * 1024 * 1024
        if not too_big:
            shutil.copy2(path, dest)
        else:
            dest_name = ''

        if ext == '.docx':
            raw_paras = docx_text(path)
        elif ext == '.pptx':
            raw_paras = pptx_text(path)
        elif ext == '.doc':
            raw_paras = doc_text(path)
        else:
            raw_paras = []
        paras = []
        for p in raw_paras:
            if p in paras:
                continue
            paras.append(p)
            if len(paras) >= 16:
                break

        size_kb = max(1, int(round(os.path.getsize(path) / 1024.0)))
        ym = re.search(r'(20\d{2})', name)
        year = ym.group(1) if ym else '2019'
        if year > '2020':
            year = '2019'

        items.append({
            'title': clean_title(name),
            'date': year,
            'sort': year + '-%02d-01' % (9 + (idx % 3)),
            'kind': guess_kind(name),
            'summary': (paras[0] if paras else '')[:60],
            'paragraphs': paras,
            'source': name,
            'file': ('assets/docs/19/' + dest_name) if dest_name else '',
            'size': ('%.0f MB · 原件未上传' % (size_kb / 1024.0)) if too_big
                    else ('%d KB' % size_kb if size_kb < 1024 else '%.1f MB' % (size_kb / 1024.0)),
            'era': '19'
        })
        print('  %-38s -> %s  %d 段' % (name[:36], dest_name, len(paras)))

    items.sort(key=lambda x: (x['sort'], x['title']))
    json.dump(items, open(META, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    total = sum(os.path.getsize(os.path.join(OUTDIR, f)) for f in os.listdir(OUTDIR))
    print('完成 %d 份，%0.1f MB -> %s' % (len(items), total / 1048576.0, META))


if __name__ == '__main__':
    main()
