"""全站体检：页面、反代、上传服务、磁盘与备份状态。

  python tools/health.py

有异常时退出码为 1，方便挂进定时任务里报警。
"""

import sys

import paramiko

HOST = '43.103.55.5'
USER = 'root'
PWD = '<TINAYI_PASS>'
ANON = 'sb_publishable_gKtwk_GgLG5P8sZ5FaxO_g_7tdMFJha'

PAGES = ['/', '/photos.html', '/travel.html', '/discuss.html', '/docs.html', '/era.html',
         '/changelog.html', '/favorites.html', '/memoir.html', '/notices.html',
         '/requests.html', '/admin.html', '/travel-edit.html']


def main():
    cli = paramiko.SSHClient()
    cli.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    cli.connect(HOST, username=USER, password=PWD, timeout=30)

    def run(cmd, timeout=90):
        _in, out, err = cli.exec_command(cmd, timeout=timeout)
        code = out.channel.recv_exit_status()
        return code, out.read().decode().strip(), err.read().decode().strip()

    problems = []

    print('=== 页面 ===')
    for p in PAGES:
        cmd = 'curl -s -o /dev/null -w "%%{http_code} %%{size_download}" https://tinayi.com%s' % p
        _c, out, _e = run(cmd)
        bits = out.split()
        code = bits[0] if bits else '---'
        kb = int(bits[1]) / 1024.0 if len(bits) > 1 else 0
        ok = code == '200'
        if not ok:
            problems.append('%s 返回 %s' % (p, code))
        print('  %s %-18s %s  %5.1f KB' % ('OK' if ok else '!!', p, code, kb))

    print('=== 接口 ===')
    W = '"%{http_code}"'          # 单个 %，别再写成 %%——这几个字符串不走 % 格式化
    checks = [
        ('反代读数据', 'curl -s -o /dev/null -w ' + W + ' "https://tinayi.com/sb/rest/v1/club_posts?select=id&limit=1" -H "apikey: ' + ANON + '"', '200'),
        ('反代认证', 'curl -s -o /dev/null -w ' + W + ' "https://tinayi.com/sb/auth/v1/health" -H "apikey: ' + ANON + '"', '200'),
        ('上传接口挡无票访问', 'curl -s -o /dev/null -w ' + W + ' -X POST https://tinayi.com/api/upload', '401'),
        ('上传目录不可列', 'curl -s -o /dev/null -w ' + W + ' https://tinayi.com/uploads/', '403'),
        ('上传服务进程', 'systemctl is-active club-upload', 'active'),
        ('Nginx 配置', 'nginx -t 2>&1 | tail -1', 'successful'),
    ]
    for label, cmd, expect in checks:
        _c, out, _e = run(cmd)
        ok = expect in out
        if not ok:
            problems.append('%s 期望含「%s」，实际「%s」' % (label, expect, out[:40]))
        print('  %s %-20s %s' % ('OK' if ok else '!!', label, out[:48] if out else '(空)'))

    print('=== 资源 ===')
    _c, out, _e = run("df -h / | tail -1 | awk '{print $3\" / \"$2\"  已用 \"$5}'")
    print('  磁盘     %s' % out)
    _c, out, _e = run('du -sh /var/www/tinayi 2>/dev/null | cut -f1')
    print('  站点     %s' % out)
    _c, out, _e = run("free -m | awk 'NR==2{printf \"%dM / %dM\", $3, $2}'")
    print('  内存     %s' % out)
    _c, out, _e = run('ls -1t /root/backups/site-*.tar.gz 2>/dev/null | head -1')
    print('  最近快照 %s' % (out or '（无）'))
    if not out:
        problems.append('服务器上没有整站快照')
    _c, out, _e = run("find /root/backups -name 'site-*.tar.gz' -mtime +10 | head -3")
    if out:
        problems.append('快照可能没有按周更新（10 天前的还在）')

    cli.close()

    print()
    if problems:
        print('发现 %d 个问题：' % len(problems))
        for p in problems:
            print('  - %s' % p)
        return 1
    print('全部正常。')
    return 0


if __name__ == '__main__':
    sys.exit(main())
