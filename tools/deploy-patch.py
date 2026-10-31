# -*- coding: utf-8 -*-
"""增量部署：只上传本次改动的文件到 tinayi.com"""
import os, posixpath, time, paramiko

HOST, USER, PWD = '43.103.55.5', 'root', '1365047758@zc'
LOCAL = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45\handover\site'
REMOTE = '/var/www/tinayi'

FILES = [
    'index.html', 'era.html', 'photos.html', 'docs.html', 'discuss.html',
    'travel.html', 'changelog.html',
    'shell.css', 'styles.css', 'member.css',
    'shell.js', 'main.js', 'member.js', 'supabase-shim.js', 'bgm.js',
]
DIRS = ['assets/bg', 'assets/deco']

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(HOST, username=USER, password=PWD, timeout=30)
sftp = c.open_sftp()


def ensure(rdir):
    parts = rdir.strip('/').split('/')
    cur = ''
    for p in parts:
        cur += '/' + p
        try:
            sftp.stat(cur)
        except IOError:
            sftp.mkdir(cur)


total = 0
t0 = time.time()
for d in DIRS:
    rdir = posixpath.join(REMOTE, d)
    ensure(rdir)
    for name in sorted(os.listdir(os.path.join(LOCAL, d.replace('/', os.sep)))):
        lp = os.path.join(LOCAL, d.replace('/', os.sep), name)
        if not os.path.isfile(lp):
            continue
        rp = posixpath.join(rdir, name)
        sftp.put(lp, rp)
        sz = os.path.getsize(lp)
        total += sz
        print('  %-28s %8.1f KB' % (d + '/' + name, sz / 1024.0))

for f in FILES:
    lp = os.path.join(LOCAL, f)
    sftp.put(lp, posixpath.join(REMOTE, f))
    sz = os.path.getsize(lp)
    total += sz
    print('  %-28s %8.1f KB' % (f, sz / 1024.0))

print('上传 %.1f MB，用时 %.0fs' % (total / 1048576.0, time.time() - t0))

# 权限
si, so, se = c.exec_command('chown -R www-data:www-data %s && find %s -type f -exec chmod 644 {} \\; '
                            '&& find %s -type d -exec chmod 755 {} \\; && du -sh %s' % (REMOTE, REMOTE, REMOTE, REMOTE))
print(so.read().decode() + se.read().decode())

# 验证
si, so, se = c.exec_command(
    'for p in index.html shell.css shell.js main.js assets/bg/bg09.jpg assets/deco/d1.png travel.html; do '
    'printf "%-24s %s\\n" $p $(curl -s -o /dev/null -w "%{http_code} %{size_download}" -H "Host: tinayi.com" http://127.0.0.1/$p); done')
print(so.read().decode())

c.close()
print('=== done ===')
