# -*- coding: utf-8 -*-
"""增量上传 18/19 届素材（照片 + 文档）和改动过的前端文件"""
import os
import time
import posixpath
import paramiko

HOST, USER, PWD = '43.103.55.5', 'root', '<TINAYI_PASS>'
LOCAL = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45\handover\site'
REMOTE = '/var/www/tinayi'

PREFIXES = ('e18a', 'e18b', 'e18c', 'e18d', 'e19a', 'e20p')

FILES = [
    'index.html', 'era.html', 'photos.html', 'docs.html',
    'main.js', 'photos.js', 'docs.js', 'era1819.js', 'shell.css', 'bgm.js',
]

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(HOST, username=USER, password=PWD, timeout=30)
sftp = c.open_sftp()


def ensure(rdir):
    cur = ''
    for p in rdir.strip('/').split('/'):
        cur += '/' + p
        try:
            sftp.stat(cur)
        except IOError:
            sftp.mkdir(cur)


def upload(local_path, remote_path):
    sftp.put(local_path, remote_path)
    return os.path.getsize(local_path)


t0 = time.time()
total = 0
n = 0

# 照片
photo_dir = os.path.join(LOCAL, 'assets', 'photos')
ensure(posixpath.join(REMOTE, 'assets/photos'))
for name in sorted(os.listdir(photo_dir)):
    if not name.startswith(PREFIXES):
        continue
    total += upload(os.path.join(photo_dir, name), posixpath.join(REMOTE, 'assets/photos', name))
    n += 1
    if n % 100 == 0:
        print('  照片 %d 个  %.1f MB  %.0fs' % (n, total / 1048576.0, time.time() - t0), flush=True)
print('照片完成 %d 个' % n, flush=True)

# 19 届文档
doc_dir = os.path.join(LOCAL, 'assets', 'docs', '19')
if os.path.isdir(doc_dir):
    ensure(posixpath.join(REMOTE, 'assets/docs/19'))
    m = 0
    for name in sorted(os.listdir(doc_dir)):
        total += upload(os.path.join(doc_dir, name), posixpath.join(REMOTE, 'assets/docs/19', name))
        m += 1
    print('文档完成 %d 个' % m, flush=True)

# 前端文件
for f in FILES:
    lp = os.path.join(LOCAL, f)
    if not os.path.isfile(lp):
        print('  缺文件', f)
        continue
    total += upload(lp, posixpath.join(REMOTE, f))

print('上传 %.1f MB，用时 %.0fs' % (total / 1048576.0, time.time() - t0), flush=True)

i, o, e = c.exec_command('chown -R www-data:www-data %s && du -sh %s && df -h /var | tail -1' % (REMOTE, REMOTE))
print(o.read().decode() + e.read().decode())

for p in ['assets/photos/e18b001.jpg', 'assets/photos/e19a001-t.jpg',
          'assets/docs/19/d1901.doc', 'era1819.js', 'main.js']:
    i, o, e = c.exec_command('curl -s -o /dev/null -w "%%{http_code} %%{size_download} %s\\n" -H "Host: tinayi.com" http://127.0.0.1/%s' % (p, p))
    print(o.read().decode().strip())

c.close()
print('=== done ===')
