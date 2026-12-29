# -*- coding: utf-8 -*-
"""备份兜底流程：当 backup-all.py 的管理 API PAT 失效时使用。

与 backup-all.py 的差异只有第 1 步：改用站点前端 anon key 走 PostgREST 导出 public 表。
注意：anon key 受 RLS 限制，auth 用户清单无法获取，行级受限表可能导出为空或缺失。
其余步骤（代码包、服务器整站快照、本地轮换、邮件包、GitHub 异地副本）与原脚本一致。
"""
import os, re, json, time, datetime, subprocess, urllib.request, urllib.error
import paramiko

ANON = 'sb_publishable_gKtwk_GgLG5P8sZ5FaxO_g_7tdMFJha'
BASE = 'https://tinayi.com/sb/rest/v1'
HOST, USER, PWD = '43.103.55.5', 'root', '<TINAYI_PASS>'
REMOTE = '/var/www/tinayi'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP_LOCAL = 8
KEEP_REMOTE = 4
PAGE = 500


def rest(table, offset=0):
    req = urllib.request.Request(
        '%s/%s?select=*' % (BASE, table),
        headers={'apikey': ANON, 'Authorization': 'Bearer ' + ANON,
                 'Range-Unit': 'items', 'Range': '%d-%d' % (offset, offset + PAGE - 1),
                 'Prefer': 'count=exact'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode()), None
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8', 'replace')[:200]
        return None, 'HTTP %d %s' % (e.code, body)
    except Exception as e:
        return None, str(e)


def ssh():
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(HOST, username=USER, password=PWD, timeout=60)
    return c


def discover(c):
    """表名来源：上次备份 + 站点 JS 里的 from('x') 调用。"""
    names = set()
    prev = os.path.join(ROOT, 'backups', '2026-11-02', 'db.json')
    if os.path.exists(prev):
        with open(prev, encoding='utf-8') as f:
            names |= {k for k in json.load(f) if not k.startswith('__')}
    i, o, e = c.exec_command(
        "grep -rhoE \"from\\('[a-z_]+'\" /var/www/tinayi/*.js /var/www/tinayi/*.html 2>/dev/null "
        "| sed \"s/from('//;s/'//\" | sort -u", timeout=60)
    for line in o.read().decode('utf-8', 'replace').split():
        names.add(line.strip())
    return sorted(names)


def dump_db(c):
    out, missing = {}, []
    for t in discover(c):
        rows, err = rest(t)
        if err:
            out[t] = {'__error__': err}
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
    out['__auth_users__'] = {'__error__': '管理 API PAT 失效，anon key 无权读取 auth.users'}
    return out, missing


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
        'quality': 'degraded-anon-rls',
        'note': '管理 API PAT 失效，本份为 anon key 降级导出：受 RLS 限制，auth 用户清单缺失。',
    }, ensure_ascii=False, indent=1).encode('utf-8')
    readme = ('# 数据库周备份\n\n这个分支由 `tools/backup-all.py` 每周自动写入。\n'
              '2026-11-08 那版为降级导出（anon/RLS）。\n').encode('utf-8')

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
    args = ['commit-tree', tree, '-m', '数据库快照 %s（降级导出）' % day]
    if parent:
        args += ['-p', parent]
    commit = _git(*args)
    _git('push', '-q', 'origin', '%s:refs/heads/backup' % commit)
    return '已推送 %s（%d 张表，%.0f KB）' % (commit[:8], len(json.loads(db_bytes)), len(db_bytes) / 1024.0)


def main():
    day = datetime.date.today().isoformat()
    dest = os.path.join(ROOT, 'backups', day)
    os.makedirs(dest, exist_ok=True)
    t0 = time.time()
    report = {'date': day, 'db_tables': 0, 'code_bytes': 0, 'remote_snapshot': '',
              'errors': [], 'db_quality': 'degraded-anon-rls'}

    c = ssh()
    sftp = c.open_sftp()

    print('[1/4] 导出数据库（anon key 降级）…', flush=True)
    db, missing = dump_db(c)
    ok = sum(1 for k, v in db.items() if isinstance(v, list))
    report['db_tables'] = ok
    report['db_missing'] = missing
    db['__meta__'] = {'quality': 'degraded-anon-rls',
                      'reason': 'Supabase 管理 API PAT 返回 401 Invalid access token',
                      'tables_exported': ok, 'auth_users': 'unavailable'}
    p = os.path.join(dest, 'db.json')
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, indent=1)
    print('      %d 张表可读，%d 张不存在，%.1f KB' % (ok, len(missing), os.path.getsize(p) / 1024.0), flush=True)

    print('[2/4] 打包站点代码…', flush=True)
    cmd = ("cd /var/www && tar czf - --exclude='assets/photos' --exclude='assets/docs' "
           "--exclude='assets/docs21' --exclude='assets/media' --exclude='assets/travel' "
           "--exclude='assets/bili' --exclude='assets/bgm' tinayi")
    si, so, se = c.exec_command(cmd, timeout=300)
    blob = so.read()
    code_path = os.path.join(dest, 'site-code.tar.gz')
    with open(code_path, 'wb') as f:
        f.write(blob)
    report['code_bytes'] = len(blob)
    print('      %.1f KB' % (len(blob) / 1024.0), flush=True)

    print('[3/4] 服务器整站快照…', flush=True)
    snap = '/root/backups/site-%s.tar.gz' % day
    cmd = ('mkdir -p /root/backups && tar czf %s -C /var/www tinayi && '
           'ls -1t /root/backups/site-*.tar.gz | tail -n +%d | xargs -r rm -f && '
           'du -sh /root/backups && ls -lh %s' % (snap, KEEP_REMOTE + 1, snap))
    si, so, se = c.exec_command(cmd, timeout=1200)
    text = (so.read().decode('utf-8', 'replace') + se.read().decode('utf-8', 'replace')).strip()
    report['remote_snapshot'] = text
    print('      ' + text.replace('\n', ' | '), flush=True)

    sftp.close()
    c.close()

    base = os.path.join(ROOT, 'backups')
    days = sorted(d for d in os.listdir(base) if os.path.isdir(os.path.join(base, d)))
    for old in days[:-KEEP_LOCAL]:
        import shutil
        shutil.rmtree(os.path.join(base, old), ignore_errors=True)

    import zipfile
    zip_path = os.path.join(base, 'site-backup-%s.zip' % day)
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(p, 'db.json')
        z.write(code_path, 'site-code.tar.gz')
    report['zip'] = zip_path
    report['zip_bytes'] = os.path.getsize(zip_path)
    print('      邮件包 %.1f MB → %s' % (report['zip_bytes'] / 1048576.0, zip_path), flush=True)

    print('[4/4] 异地快照 → GitHub backup 分支…', flush=True)
    try:
        report['offsite'] = push_snapshot(p, day)
        print('      ' + report['offsite'], flush=True)
    except Exception as e:
        report['errors'].append('offsite: %s' % e)
        print('      跳过（%s）' % e, flush=True)

    report['seconds'] = round(time.time() - t0, 1)
    with open(os.path.join(dest, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print('完成，用时 %.1fs → %s' % (report['seconds'], dest), flush=True)


if __name__ == '__main__':
    main()
