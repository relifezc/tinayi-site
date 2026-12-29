# -*- coding: utf-8 -*-
"""上传 20 届新增的 71 张照片（原图 + 缩略图）"""
import os, posixpath, time, paramiko, json

HOST, USER, PWD = '43.103.55.5', 'root', '<TINAYI_PASS>'
LOCAL = r'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/handover/site'
REMOTE = '/var/www/tinayi/assets/photos'

man = json.load(open(os.path.join(LOCAL, '..', '..', 'tools', 'solo20-manifest.json'), encoding='utf-8'))
files = []
for m in man:
    files.append('assets/photos/%s.jpg' % m['key'])
    files.append('assets/photos/%s-t.jpg' % m['key'])

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(HOST, username=USER, password=PWD, timeout=30)
sftp = c.open_sftp()

total = 0
t0 = time.time()
for i, f in enumerate(files, 1):
    lp = os.path.join(LOCAL, f.replace('/', os.sep))
    rp = posixpath.join('/var/www/tinayi', f)
    sftp.put(lp, rp)
    total += os.path.getsize(lp)
    if i % 20 == 0 or i == len(files):
        print('  %3d/%d  %.1f MB  %.0fs' % (i, len(files), total / 1048576.0, time.time() - t0), flush=True)

print('上传 %.1f MB，%d 个文件，用时 %.0fs' % (total / 1048576.0, len(files), time.time() - t0))

si, so, se = c.exec_command('chown -R www-data:www-data /var/www/tinayi/assets/photos && '
                            'find /var/www/tinayi/assets/photos -type f -exec chmod 644 {} \\; && '
                            'ls /var/www/tinayi/assets/photos | grep -c "\\.jpg$"')
print(so.read().decode() + se.read().decode())

si, so, se = c.exec_command(
    'for p in assets/photos/p53.jpg assets/photos/p123.jpg assets/photos/p90-t.jpg photos.js; do '
    'printf "%-28s %s\\n" $p $(curl -s -o /dev/null -w "%{http_code} %{size_download}" https://tinayi.com/$p); done')
print(so.read().decode())

c.close()
print('=== done ===')
