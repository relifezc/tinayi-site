# -*- coding: utf-8 -*-
"""仅本地补救备份：SSH 不可用时的最后手段。

前提：backup-all.py 管理 API PAT 失效（401）+ 服务器 SSH 无法建立连接。
本脚本：
  1. 通过 tinayi.com 的 Supabase REST 代理（anon key）导出 public 表；
     表清单来自上一份本地备份（2026-11-02）。
  2. 把 db.json 推到 GitHub 私有仓库 backup 分支（只动对象库，不碰工作区）。
  3. 打一个仅含 db.json 的 zip。
不做：站点代码包、服务器整站快照（需要 SSH）。
数据质量：anon key 受 RLS 限制，auth 用户清单缺失，受限表可能不全。
"""
import os, json, datetime, subprocess, urllib.request, urllib.error

ANON = 'sb_publishable_gKtwk_GgLG5P8sZ5FaxO_g_7tdMFJha'
BASE = 'https://tinayi.com/sb/rest/v1'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = 500
PREV = os.path.join(ROOT, 'backups', '2026-11-02', 'db.json')


def rest(table, offset=0):
    req = urllib.request.Request(
        '%s/%s?select=*' % (BASE, table),
        headers={'apikey': ANON, 'Authorization': 'Bearer ' + ANON,
                 'Range-Unit': 'items', 'Range': '%d-%d' % (offset, offset + PAGE - 1)})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode()), None
    except urllib.error.HTTPError as e:
        return None, 'HTTP %d %s' % (e.code, e.read().decode('utf-8', 'replace')[:120])
    except Exception as e:
        return None, str(e)


def _git(*args, **kw):
    r = subprocess.run(['git'] + list(args), cwd=ROOT, capture_output=True, input=kw.get('data'))
    if r.returncode != 0:
        raise RuntimeError((r.stderr or r.stdout).decode('utf-8', 'replace').strip()[:200])
    return r.stdout.decode('utf-8', 'replace').strip()


def push_snapshot(db_path, day):
    with open(db_path, 'rb') as f:
        db_bytes = f.read()
    code_sha = ''
    try:
        code_sha = _git('rev-parse', '--short', 'HEAD')
    except Exception:
        pass
    meta = json.dumps({
        'date': day,
        'snapshotAt': datetime.datetime.now().isoformat(timespec='seconds'),
        'siteCodeCommit': code_sha,
        'bytes': len(db_bytes),
        'quality': 'degraded-anon-rls-no-ssh',
        'note': '管理 API PAT 失效且服务器 SSH 不可达，本份为 anon key 降级导出：'
                '受 RLS 限制，auth 用户清单缺失，且本周无代码包/服务器快照。',
    }, ensure_ascii=False, indent=1).encode('utf-8')
    readme = ('# 数据库周备份\n\n这个分支由 `tools/backup-all.py` 每周自动写入。\n'
              '2026-11-08 那版为降级导出（anon/RLS，且本周 SSH 不可达无服务器快照）。\n').encode('utf-8')

    def blob(data):
        r = subprocess.run(['git', 'hash-object', '-w', '--stdin'], cwd=ROOT,
                           capture_output=True, input=data)
        if r.returncode != 0:
            raise RuntimeError(r.stderr.decode('utf-8', 'replace')[:200])
        return r.stdout.decode().strip()

    b_db, b_meta, b_readme = blob(db_bytes), blob(meta), blob(readme)
    sub = ('100644 blob %s\tdb.json\n100644 blob %s\tmeta.json\n' % (b_db, b_meta)).encode()
    sub_tree = _git('mktree', data=sub)
    root = ('040000 tree %s\tlatest\n100644 blob %s\tREADME.md\n' % (sub_tree, b_readme)).encode()
    tree = _git('mktree', data=root)
    parent = ''
    try:
        ref = _git('ls-remote', 'origin', 'refs/heads/backup')
        if ref:
            parent = ref.split()[0]
    except Exception:
        pass
    args = ['commit-tree', tree, '-m', '数据库快照 %s（降级导出，SSH 不可达）' % day]
    if parent:
        args += ['-p', parent]
    commit = _git(*args)
    _git('push', '-q', 'origin', '%s:refs/heads/backup' % commit)
    return '已推送 %s（%d 张表，%.0f KB）' % (commit[:8], len(json.loads(db_bytes)), len(db_bytes) / 1024.0)


def main():
    day = datetime.date.today().isoformat()
    dest = os.path.join(ROOT, 'backups', day)
    os.makedirs(dest, exist_ok=True)
    p = os.path.join(dest, 'db.json')

    with open(PREV, encoding='utf-8') as f:
        names = sorted(k for k in json.load(f) if not k.startswith('__'))
    print('[1/3] REST 降级导出 %d 张表…' % len(names), flush=True)
    out, missing, errs = {}, [], []
    for t in names:
        rows, err = rest(t)
        if err:
            out[t] = {'__error__': err}
            errs.append(t)
            if 'PGRST205' in err or '404' in err:
                missing.append(t)
            continue
        allrows = list(rows)
        while len(rows) == PAGE:
            rows, err = rest(t, len(allrows))
            if err or not rows:
                break
            allrows.extend(rows)
        out[t] = allrows
    ok = sum(1 for v in out.values() if isinstance(v, list))
    out['__meta__'] = {'quality': 'degraded-anon-rls-no-ssh',
                       'reason': 'Supabase 管理 API PAT 401 + 服务器 SSH 不可达（本次为 REST 降级导出）',
                       'tables_exported': ok, 'tables_failed': errs, 'auth_users': 'unavailable'}
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print('      %d 张表可读，%d 张失败，%.1f KB' % (ok, len(errs), os.path.getsize(p) / 1024.0), flush=True)
    if errs:
        print('      失败表: %s' % ', '.join(errs), flush=True)

    # 本地轮换（只清目录，zip 单独算）
    base = os.path.join(ROOT, 'backups')
    days = sorted(d for d in os.listdir(base) if os.path.isdir(os.path.join(base, d)))
    for old in days[:-8]:
        import shutil
        shutil.rmtree(os.path.join(base, old), ignore_errors=True)

    import zipfile
    zip_path = os.path.join(base, 'site-backup-%s.zip' % day)
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(p, 'db.json')
    print('      邮件包（仅 db.json）%.1f MB → %s' % (os.path.getsize(zip_path) / 1048576.0, zip_path), flush=True)

    print('[2/3] 异地快照 → GitHub backup 分支…', flush=True)
    try:
        print('      ' + push_snapshot(p, day), flush=True)
    except Exception as e:
        print('      跳过（%s）' % e, flush=True)

    print('[3/3] 站点代码包 / 服务器整站快照：跳过（SSH 不可达，需人工排查 22 端口）', flush=True)
    print('完成（降级备份）', flush=True)


if __name__ == '__main__':
    main()
