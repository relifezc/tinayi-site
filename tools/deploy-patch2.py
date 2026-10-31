# -*- coding: utf-8 -*-
"""增量部署（本轮）：前端文件 + 两首新 BGM"""
import os, posixpath, time, paramiko

HOST, USER, PWD = '43.103.55.5', 'root', '1365047758@zc'
LOCAL = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45\handover\site'
REMOTE = '/var/www/tinayi'

FILES = [
    'index.html', 'era.html', 'photos.html', 'docs.html', 'discuss.html',
    'travel.html', 'travel-post.html', 'travel-edit.html', 'changelog.html', 'admin.html',
    'notices.html', 'favorites.html', 'requests.html', 'memoir.html',
    'shell.css', 'styles.css', 'member.css',
    'shell.js', 'main.js', 'member.js', 'supabase-shim.js', 'bgm.js', 'admin.js',
    'social.js', 'social-pages.js', 'travel-edit.js',
    'docs.js', 'photos.js', 'era21.js', 'era1819.js',
    'travel-posts.js', 'travel.js', 'travel-post.js',
    'travel-bodies/yokohama-1.js', 'travel-bodies/yokohama-2.js', 'travel-bodies/kansai.js',
    'assets/travel/tokyo-cover.jpg', 'assets/travel/tokyo-night.jpg',
]

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(HOST, username=USER, password=PWD, timeout=30)
sftp = c.open_sftp()

total = 0
t0 = time.time()
for f in FILES:
    lp = os.path.join(LOCAL, f.replace('/', os.sep))
    rp = posixpath.join(REMOTE, f)
    rdir = posixpath.dirname(rp)
    try:
        sftp.stat(rdir)
    except IOError:
        sftp.mkdir(rdir)
    sftp.put(lp, rp)
    sz = os.path.getsize(lp)
    total += sz
    print('  %-30s %8.1f KB' % (f, sz / 1024.0))

print('上传 %.1f MB，用时 %.0fs' % (total / 1048576.0, time.time() - t0))

si, so, se = c.exec_command('chown -R www-data:www-data %s && find %s -type f -exec chmod 644 {} \\; '
                            '&& find %s -type d -exec chmod 755 {} \\; && du -sh %s' % (REMOTE, REMOTE, REMOTE, REMOTE))
print(so.read().decode() + se.read().decode())

si, so, se = c.exec_command(
    'for p in index.html shell.css shell.js changelog.html admin.html admin.js; do '
    'printf "%-24s %s\\n" $p $(curl -s -o /dev/null -w "%{http_code} %{size_download}" https://tinayi.com/$p); done')
print(so.read().decode())

c.close()
print('=== done ===')
