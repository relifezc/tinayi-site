# -*- coding: utf-8 -*-
"""每周备份：Supabase 数据导出（JSON）+ 服务器整站快照（服务器留 4 份，本地留代码与数据库）

用法：python tools/backup-all.py
产物：
  backups/YYYY-MM-DD/db.json            所有 public 表的数据（含 auth 用户清单）
  backups/YYYY-MM-DD/site-code.tar.gz   站点代码（不含 assets 图片）
  backups/YYYY-MM-DD/meta.json          本次备份的时间与技术信息
  服务器 /root/backups/site-YYYY-MM-DD.tar.gz   整站快照（含图片），保留最近 4 份
"""
import os, sys, json, time, io, tarfile, datetime, subprocess, urllib.request, urllib.error
import paramiko

PAT = 'sbp_fc5719b99e8df9dcb2eb0722c029cac796d9d2c7'
REF = 'rslmvoocyvaufddstijy'
HOST, USER, PWD = '43.103.55.5', 'root', '<TINAYI_PASS>'
REMOTE = '/var/www/tinayi'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP_LOCAL = 8
KEEP_REMOTE = 4


def sql(query):
    data = json.dumps({'query': query}).encode()
    req = urllib.request.Request(
        'https://api.supabase.com/v1/projects/%s/database/query' % REF,
        data=data,
        headers={'Authorization': 'Bearer ' + PAT, 'Content-Type': 'application/json'},
        method='POST')
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode())


def dump_db():
    out = {}
    tables = sql("select table_name from information_schema.tables "
                 "where table_schema='public' and table_type='BASE TABLE' order by 1")
    names = [t['table_name'] for t in tables]
    for n in names:
        try:
            rows = sql('select coalesce(jsonb_agg(t), \'[]\'::jsonb) as d from public.%s t' % n)
            out[n] = rows[0]['d'] if rows else []
        except Exception as e:
            out[n] = {'__error__': str(e)}
    try:
        users = sql("select id, email, created_at, last_sign_in_at from auth.users order by created_at")
        out['__auth_users__'] = users
    except Exception as e:
        out['__auth_users__'] = {'__error__': str(e)}
    return out


def ssh():
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(HOST, username=USER, password=PWD, timeout=60)
    return c


def _git(*args, **kw):
    r = subprocess.run(['git'] + list(args), cwd=ROOT, capture_output=True, input=kw.get('data'))
    if r.returncode != 0:
        raise RuntimeError((r.stderr or r.stdout).decode('utf-8', 'replace').strip()[:200])
    return r.stdout.decode('utf-8', 'replace').strip()


def push_snapshot(db_path, day):
    """把 db.json 推到 GitHub 私有仓库的 backup 分支。

    只动 Git 对象库，不碰工作区——当前分支和未提交的改动都不受影响。
    每次覆盖 latest/db.json，历史版本留在分支的提交里，随时能翻回任意一周。
    """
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
        'note': '数据库全量快照。每周一份，覆盖 latest/db.json，旧版本在分支历史里。',
    }, ensure_ascii=False, indent=1).encode('utf-8')

    readme = (
        '# 数据库周备份\n\n'
        '这个分支由 `tools/backup-all.py` 每周自动写入，不属于站点代码。\n\n'
        '- `latest/db.json` — 最新一份全量数据库快照（16 张表 + 账号清单）\n'
        '- `latest/meta.json` — 这份快照的时间与对应的代码提交\n\n'
        '想看更早的版本：`git log origin/backup -- latest/db.json`，'
        '然后 `git show <提交>:latest/db.json > 旧快照.json`。\n\n'
        '还原方式：照 `sql/` 里的迁移建表，再把 db.json 按表导回。\n'
    ).encode('utf-8')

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

    args = ['commit-tree', tree, '-m', '数据库快照 %s' % day]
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
    report = {'date': day, 'db_tables': 0, 'code_bytes': 0, 'remote_snapshot': '', 'errors': []}

    # 1. 数据库
    print('[1/4] 导出数据库…', flush=True)
    db = dump_db()
    report['db_tables'] = len(db)
    with open(os.path.join(dest, 'db.json'), 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, indent=1)
    print('      %d 张表，%.1f KB' % (len(db), os.path.getsize(os.path.join(dest, 'db.json')) / 1024.0), flush=True)

    # 2. 站点代码（不含图片），本地留一份
    print('[2/4] 打包站点代码…', flush=True)
    c = ssh()
    sftp = c.open_sftp()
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

    # 3. 整站快照（含图片）留在服务器，轮换
    print('[3/4] 服务器整站快照…', flush=True)
    snap = '/root/backups/site-%s.tar.gz' % day
    cmd = ('mkdir -p /root/backups && tar czf %s -C /var/www tinayi && '
           'ls -1t /root/backups/site-*.tar.gz | tail -n +%d | xargs -r rm -f && '
           'du -sh /root/backups && ls -lh %s' % (snap, KEEP_REMOTE + 1, snap))
    si, so, se = c.exec_command(cmd, timeout=1200)
    text = (so.read().decode() + se.read().decode()).strip()
    report['remote_snapshot'] = text
    print('      ' + text.replace('\n', ' | '), flush=True)

    sftp.close()
    c.close()

    # 4. 本地轮换
    base = os.path.join(ROOT, 'backups')
    days = sorted(d for d in os.listdir(base) if os.path.isdir(os.path.join(base, d)))
    for old in days[:-KEEP_LOCAL]:
        import shutil
        shutil.rmtree(os.path.join(base, old), ignore_errors=True)

    # 5. 打成一个 zip，方便直接当邮件附件发出去
    import zipfile
    zip_path = os.path.join(base, 'site-backup-%s.zip' % day)
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(os.path.join(dest, 'db.json'), 'db.json')
        z.write(code_path, 'site-code.tar.gz')
    report['zip'] = zip_path
    report['zip_bytes'] = os.path.getsize(zip_path)
    print('      邮件包 %.1f MB → %s' % (report['zip_bytes'] / 1048576.0, zip_path), flush=True)

    # 6. 异地副本：把数据库快照推到 GitHub 私有仓库的 backup 分支
    print('[4/4] 异地快照 → GitHub backup 分支…', flush=True)
    try:
        report['offsite'] = push_snapshot(os.path.join(dest, 'db.json'), day)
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
