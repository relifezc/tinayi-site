# -*- coding: utf-8 -*-
"""每天唤醒：从服务器上请求一次 Supabase，避免免费项目 7 天无请求被暂停。

用法：python tools/keepalive.py
"""
import sys, paramiko

HOST, USER, PWD = '43.103.55.5', 'root', '<TINAYI_PASS>'
ANON = 'sb_publishable_gKtwk_GgLG5P8sZ5FaxO_g_7tdMFJha'
URL = 'https://rslmvoocyvaufddstijy.supabase.co/rest/v1/club_posts?select=id&limit=1'


def main():
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(HOST, username=USER, password=PWD, timeout=30)
    cmd = ('curl -s -o /dev/null -m 20 -w "%%{http_code}" -H "apikey: %s" "%s"' % (ANON, URL))
    si, so, se = c.exec_command(cmd, timeout=60)
    code = so.read().decode().strip()
    err = se.read().decode().strip()
    c.close()
    print('supabase keepalive -> HTTP %s %s' % (code or '(no response)', err[:200]))
    # 200 = 正常，404/401 也算「服务醒着」，只有连不上或 5xx 才报警
    if code in ('200', '204', '401', '404'):
        return 0
    return 1


if __name__ == '__main__':
    sys.exit(main())
