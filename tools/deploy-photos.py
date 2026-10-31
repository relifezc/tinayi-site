# -*- coding: utf-8 -*-
"""并行上传照片：assets/photos（本轮新增的 key）+ assets/travel 下三篇游记的图"""
import os, sys, time, posixpath, threading, queue
import paramiko

HOST, USER, PWD = '43.103.55.5', 'root', '1365047758@zc'
LOCAL = r'C:\Users\zhong\WorkBuddy\2026-10-30-18-39-45\handover\site'
REMOTE = '/var/www/tinayi'
WORKERS = 4


MODE = (sys.argv[1] if len(sys.argv) > 1 else 'all').lower()


def collect():
    files = []
    if MODE in ('all', 'photos'):
        keys = ['e18e', 'e19b', 'e19c', 'e19d']
        pdir = os.path.join(LOCAL, 'assets', 'photos')
        for n in sorted(os.listdir(pdir)):
            if any(n.startswith(k) for k in keys) and n.endswith('.jpg'):
                files.append('assets/photos/' + n)
    if MODE in ('all', 'travel'):
        for slug in ('yokohama-1', 'yokohama-2', 'kansai'):
            d = os.path.join(LOCAL, 'assets', 'travel', slug)
            if os.path.isdir(d):
                for n in sorted(os.listdir(d)):
                    if n.endswith('.jpg'):
                        files.append('assets/travel/%s/%s' % (slug, n))
    return files


def worker(q, stats, idx):
    cli = paramiko.SSHClient()
    cli.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    cli.connect(HOST, username=USER, password=PWD, timeout=30)
    sftp = cli.open_sftp()
    made = set()
    while True:
        try:
            rel = q.get_nowait()
        except queue.Empty:
            break
        lp = os.path.join(LOCAL, rel.replace('/', os.sep))
        rp = posixpath.join(REMOTE, rel)
        rdir = posixpath.dirname(rp)
        if rdir not in made:
            parts = rdir.strip('/').split('/')
            cur = ''
            for p in parts:
                cur += '/' + p
                try:
                    sftp.stat(cur)
                except IOError:
                    try:
                        sftp.mkdir(cur)
                    except IOError:
                        pass
            made.add(rdir)
        try:
            sftp.put(lp, rp)
            stats['ok'] += 1
        except Exception as e:
            stats['fail'] += 1
            print('  !! %s %s' % (rel, e), flush=True)
        n = stats['ok'] + stats['fail']
        if n % 60 == 0:
            print('  ..%d/%d  %.0fs' % (n, stats['total'], time.time() - stats['t0']), flush=True)
        q.task_done()
    sftp.close()
    cli.close()


def main():
    files = collect()
    total_bytes = sum(os.path.getsize(os.path.join(LOCAL, f.replace('/', os.sep))) for f in files)
    print('待传 %d 个文件，共 %.1f MB' % (len(files), total_bytes / 1048576.0))

    q = queue.Queue()
    for f in files:
        q.put(f)
    stats = {'ok': 0, 'fail': 0, 'total': len(files), 't0': time.time()}
    ts = [threading.Thread(target=worker, args=(q, stats, i)) for i in range(WORKERS)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()

    cli = paramiko.SSHClient()
    cli.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    cli.connect(HOST, username=USER, password=PWD, timeout=30)
    cmd = ('chown -R www-data:www-data %s && find %s -type f -exec chmod 644 {} \\; '
           '&& find %s -type d -exec chmod 755 {} \\; && du -sh %s && du -sh %s/assets/photos'
           % (REMOTE, REMOTE, REMOTE, REMOTE, REMOTE))
    i, o, e = cli.exec_command(cmd)
    print(o.read().decode().strip() or e.read().decode().strip())
    cli.close()
    print('成功 %d，失败 %d，用时 %.0fs' % (stats['ok'], stats['fail'], time.time() - stats['t0']))


if __name__ == '__main__':
    main()
