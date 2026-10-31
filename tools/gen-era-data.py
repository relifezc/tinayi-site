# -*- coding: utf-8 -*-
"""把整理好的 18/19 届照片清单写成站内数据文件 era1819.js"""
import os
import json

ROOT = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45'
OUT = os.path.join(ROOT, 'handover', 'site', 'era1819.js')


def keys(prefix):
    path = os.path.join(ROOT, 'tools', 'photo-report-%s.json' % prefix)
    rows = json.load(open(path, encoding='utf-8'))
    return [r['key'] for r in rows]


def main():
    e18a = keys('e18a')      # 2018 招新
    e18b = keys('e18b')      # 2018 动漫之夜
    e18c = keys('e18c')      # 落姐黑历史（02 类）
    e18d = keys('e18d')      # 官图
    e19a = keys('e19a')      # 2019 漫展（02 类）
    e20p = keys('e20p')      # 迫害素材（02 类 20 届）

    art = ['e18d001', 'e18d002', 'e18d003', 'e18d004', 'e18d005', 'e18d006',
           'e18d007', 'e18d009', 'e18d017', 'e18d018', 'e18d019']
    design = ['e18d008', 'e18d010', 'e18d011', 'e18d013', 'e18d014', 'e18d015', 'e18d016']

    data = {
        'era18': {
            'groups': [
                {'id': 'e18a', 'name': '2018 社团招新', 'tag': '招新摊位 · 第一次见面', 'photos': e18a},
                {'id': 'e18b', 'name': '2018 天翼动漫之夜', 'tag': '2018.12.15 · 舞台剧与节目', 'photos': e18b},
            ]
        },
        'era19': {'groups': []},
        'silly': {'18': e18c, '19': e19a, '20': e20p},
        'art': art,
        'design': design,
    }

    js = ['/* 18 / 19 届素材清单，由 tools/gen-era-data.py 生成 */',
          'window.ERA1819 = %s;' % json.dumps(data, ensure_ascii=False, indent=1),
          '']
    open(OUT, 'w', encoding='utf-8').write('\n'.join(js))
    print('写入', OUT)
    print('18招新', len(e18a), '| 18动漫之夜', len(e18b), '| 落姐', len(e18c),
          '| 漫展', len(e19a), '| 迫害', len(e20p), '| 官图04', len(art), '| 官图05', len(design))


if __name__ == '__main__':
    main()
