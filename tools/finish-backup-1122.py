# -*- coding: utf-8 -*-
"""补齐 2026-11-22 备份的第 2~4 步：代码包、服务器快照、GitHub 推送、邮件包。db.json 已就绪。"""
import os, sys, zipfile, datetime, time
import importlib.util
_spec = importlib.util.spec_from_file_location(
    'backup_fallback', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'backup-fallback.py'))
backup_fallback = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(backup_fallback)
ssh, push_snapshot, ROOT = backup_fallback.ssh, backup_fallback.push_snapshot, backup_fallback.ROOT

day = datetime.date.today().isoformat()
dest = os.path.join(ROOT, 'backups', day)
db_path = os.path.join(dest, 'db.json')
t0 = time.time()

c = ssh()
print('SSH ok', flush=True)

print('[2/4] 打包站点代码…', flush=True)
cmd = ("cd /var/www && tar czf /tmp/site-code-%s.tar.gz --exclude='assets/photos' "
       "--exclude='assets/docs' --exclude='assets/docs21' --exclude='assets/media' "
       "--exclude='assets/travel' --exclude='assets/bili' --exclude='assets/bgm' "
       "tinayi && ls -l /tmp/site-code-%s.tar.gz"
       % (day, day))
si, so, se = c.exec_command(cmd, timeout=600)
out = so.read().decode() + se.read().decode()
print('  ', out.strip().replace('\n', ' | '), flush=True)
sftp = c.open_sftp()
code_path = os.path.join(dest, 'site-code.tar.gz')
sftp.get('/tmp/site-code-%s.tar.gz' % day, code_path)
sftp.remove('/tmp/site-code-%s.tar.gz' % day)
print('  本地 %.1f KB' % (os.path.getsize(code_path) / 1024.0), flush=True)

print('[3/4] 服务器整站快照…', flush=True)
snap = '/root/backups/site-%s.tar.gz' % day
cmd = ('mkdir -p /root/backups && tar czf %s -C /var/www tinayi && '
       'ls -1t /root/backups/site-*.tar.gz | tail -n +5 | xargs -r rm -f && '
       'du -sh /root/backups && ls -lh %s' % (snap, snap))
si, so, se = c.exec_command(cmd, timeout=1200)
print('  ', (so.read().decode() + se.read().decode()).strip().replace('\n', ' | '), flush=True)
sftp.close()
c.close()

print('[3.5/4] 重建邮件包…', flush=True)
zip_path = os.path.join(ROOT, 'backups', 'site-backup-%s.zip' % day)
with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
    z.write(db_path, 'db.json')
    z.write(code_path, 'site-code.tar.gz')
print('  %.1f MB → %s' % (os.path.getsize(zip_path) / 1048576.0, zip_path), flush=True)

print('[4/4] 异地快照 → GitHub backup 分支…', flush=True)
print('  ' + push_snapshot(db_path, day), flush=True)
print('完成，用时 %.1fs' % (time.time() - t0), flush=True)
