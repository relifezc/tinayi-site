"""一条命令收工：提交 → 推送 → 部署。

  python tools/ship.py "改了 03 板块背景"
  python tools/ship.py "补了两张社团照" --assets travel
  python tools/ship.py --no-push "先只提交"

没改动时会跳过提交，直接走部署（方便只改服务器文件的场景）。
"""

import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def git(*args, check=True):
    r = subprocess.run(['git'] + list(args), cwd=ROOT, capture_output=True)
    out = r.stdout.decode('utf-8', 'replace').strip()
    err = r.stderr.decode('utf-8', 'replace').strip()
    if check and r.returncode != 0:
        raise SystemExit('git %s 失败：\n%s' % (' '.join(args), err or out))
    return out


def main():
    args = sys.argv[1:]
    no_push = '--no-push' in args
    args = [a for a in args if a != '--no-push']

    msg = None
    if '--assets' in args:
        i = args.index('--assets')
        msg = args[0] if i > 0 else None
        assets = args[i + 1:]
    else:
        assets = []
        msg = args[0] if args else None

    git('add', '-A')
    staged = git('diff', '--cached', '--name-only', check=False)
    if staged:
        lines = staged.split('\n')
        print('待提交 %d 个文件：' % len(lines))
        for ln in lines[:12]:
            print('  ', ln)
        if len(lines) > 12:
            print('   ...还有 %d 个' % (len(lines) - 12))
        commit_msg = msg or ('更新 %d 个文件' % len(lines))
        git('commit', '-m', commit_msg)
        print('已提交：%s' % commit_msg)
    else:
        print('没有代码改动，跳过提交。')

    if staged and not no_push:
        try:
            print(git('push'))
        except SystemExit as e:
            print(e)
            print('（推送失败，本地提交已保留；配好 remote 后重新 push 即可）')

    cmd = [sys.executable, os.path.join(ROOT, 'tools', 'deploy.py')] + assets
    print('\n开始部署…')
    subprocess.run(cmd, cwd=ROOT)


if __name__ == '__main__':
    main()
