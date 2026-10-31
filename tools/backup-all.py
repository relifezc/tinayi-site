# -*- coding: utf-8 -*-
"""每周备份：Supabase 数据导出（JSON）+ 服务器整站快照（服务器留 4 份，本地留代码与数据库）

用法：python tools/backup-all.py
产物：
  backups/YYYY-MM-DD/db.json            所有 public 表的数据（含 auth 用户清单）
  backups/YYYY-MM-DD/site-code.tar.gz   站点代码（不含 assets 图片）
  backups/YYYY-MM-DD/meta.json          本次备份的时间与技术信息
  服务器 /root/backups/site-YYYY-MM-DD.tar.gz   整站快照（含图片），保留最近 4 份
"""
import os, sys, json, time, io, tarfile, datetime, urllib.request, urllib.error
import paramiko

PAT = 'sbp_fc5719b99e8df9dcb2eb0722c029cac796d9d2c7'
REF = 'rslmvoocyvaufddstijy'
HOST, USER, PWD = '43.103.55.5', 'root', '1365047758@zc'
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


def main():
    day = datetime.date.today().isoformat()
    dest = os.path.join(ROOT, 'backups', day)
    os.makedirs(dest, exist_ok=True)
    t0 = time.time()
    report = {'date': day, 'db_tables': 0, 'code_bytes': 0, 'remote_snapshot': '', 'errors': []}

    # 1. 数据库
    print('[1/3] 导出数据库…', flush=True)
    db = dump_db()
    report['db_tables'] = len(db)
    with open(os.path.join(dest, 'db.json'), 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, indent=1)
    print('      %d 张表，%.1f KB' % (len(db), os.path.getsize(os.path.join(dest, 'db.json')) / 1024.0), flush=True)

    # 2. 站点代码（不含图片），本地留一份
    print('[2/3] 打包站点代码…', flush=True)
    c = ssh()
    sftp = c.open_sftp()
    cmd = ("cd /var/www && tar czf - --exclude='assets/photos' --exclude='assets/docs' "
           "--exclude='assets/docs21' --exclude='assets/media' --exclude='assets/travel' "
           "--exclude='assets/bili' tinayi")
    si, so, se = c.exec_command(cmd, timeout=300)
    blob = so.read()
    code_path = os.path.join(dest, 'site-code.tar.gz')
    with open(code_path, 'wb') as f:
        f.write(blob)
    report['code_bytes'] = len(blob)
    print('      %.1f KB' % (len(blob) / 1024.0), flush=True)

    # 3. 整站快照（含图片）留在服务器，轮换
    print('[3/3] 服务器整站快照…', flush=True)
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

    report['seconds'] = round(time.time() - t0, 1)
    with open(os.path.join(dest, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print('完成，用时 %.1fs → %s' % (report['seconds'], dest), flush=True)


if __name__ == '__main__':
    main()
