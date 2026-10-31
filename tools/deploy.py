"""一键部署：把本地 handover/site 的改动同步到服务器。

用法：
  python tools/deploy.py                # 只同步代码（html/js/css + travel-bodies），约 840KB
  python tools/deploy.py docs travel    # 额外同步指定 assets 子目录
  python tools/deploy.py --all          # 代码 + 全部 assets（420MB，慢）
  python tools/deploy.py --dry          # 只列出将要上传的文件，不真传

服务器：（香港轻量，站点根 /var/www/tinayi）
"""

import os
import sys
import time

import paramiko

HOST = '43.103.55.5'
USER = 'root'
PWD = os.environ.get('TINAYI_PASS', '1365047758@zc')
ROOT = '/var/www/tinayi'

LOCAL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'handover', 'site')
CODE_EXT = ('.html', '.js', '.css', '.json', '.svg', '.ico', '.txt', '.webmanifest')


def code_files():
    """站点根目录的代码文件 + travel-bodies 里的长文数据。"""
    out = []
    for name in sorted(os.listdir(LOCAL)):
        p = os.path.join(LOCAL, name)
        if os.path.isfile(p) and name.lower().endswith(CODE_EXT):
            out.append((p, name))
    bodies = os.path.join(LOCAL, 'travel-bodies')
    if os.path.isdir(bodies):
        for name in sorted(os.listdir(bodies)):
            if name.endswith('.js'):
                out.append((os.path.join(bodies, name), 'travel-bodies/' + name))
    return out


def asset_files(subdirs):
    out = []
    for sub in subdirs:
        base = os.path.join(LOCAL, 'assets', sub)
        if not os.path.isdir(base):
            print('  跳过（本地没有）: assets/%s' % sub)
            continue
        for dirpath, _dirnames, filenames in os.walk(base):
            for fn in filenames:
                p = os.path.join(dirpath, fn)
                rel = os.path.relpath(p, LOCAL).replace('\\', '/')
                out.append((p, rel))
    return out


def main():
    args = [a for a in sys.argv[1:]]
    dry = '--dry' in args
    args = [a for a in args if a != '--dry']
    all_assets = '--all' in args
    subs = [a for a in args if a != '--all']

    tasks = code_files()
    if all_assets:
        assets_dir = os.path.join(LOCAL, 'assets')
        subs = sorted(d for d in os.listdir(assets_dir) if os.path.isdir(os.path.join(assets_dir, d)))
    if subs:
        tasks += asset_files(subs)

    total = sum(os.path.getsize(p) for p, _ in tasks)
    print('待同步 %d 个文件，共 %.1f MB' % (len(tasks), total / 1048576.0), flush=True)
    if dry:
        for _p, rel in tasks[:60]:
            print('  ', rel)
        if len(tasks) > 60:
            print('   ...还有 %d 个' % (len(tasks) - 60))
        return

    cli = paramiko.SSHClient()
    cli.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    cli.connect(HOST, username=USER, password=PWD, timeout=30)
    sftp = cli.open_sftp()

    sent = 0
    sent_bytes = 0
    t0 = time.time()
    for i, (path, rel) in enumerate(tasks, 1):
        remote = ROOT + '/' + rel
        size = os.path.getsize(path)
        try:
            if sftp.stat(remote).st_size == size:
                continue
        except IOError:
            pass
        rdir = os.path.dirname(remote)
        try:
            sftp.stat(rdir)
        except IOError:
            cli.exec_command('mkdir -p %s' % rdir)[1].channel.recv_exit_status()
        sftp.put(path, remote)
        sftp.chmod(remote, 0o644)
        sent += 1
        sent_bytes += size
        if sent % 20 == 0 or i == len(tasks):
            print('  已传 %d/%d' % (i, len(tasks)), flush=True)

    sftp.close()

    def run(cmd):
        _in, out, err = cli.exec_command(cmd, timeout=120)
        code = out.channel.recv_exit_status()
        return code, out.read().decode(), err.read().decode()

    # 保险：站点目录必须可读可进入
    run('chmod 755 %s && find %s -type d -exec chmod 755 {} +' % (ROOT, ROOT))

    _code, out, _err = run('curl -s -o /dev/null -w "%{http_code}" https://tinayi.com/')
    cli.close()

    print('\n完成：上传 %d 个文件，%.1f KB，用时 %.1fs' % (sent, sent_bytes / 1024.0, time.time() - t0))
    print('首页自检：HTTP %s' % out.strip())


if __name__ == '__main__':
    main()
