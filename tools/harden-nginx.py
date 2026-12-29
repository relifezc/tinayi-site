"""给 nginx 加自愈：失败自动重启 + 每 5 分钟巡检；顺便看下证书到期时间。"""
import paramiko

HOST, USER, PWD = '43.103.55.5', 'root', '<TINAYI_PASS>'

DROPIN_DIR = '/etc/systemd/system/nginx.service.d'
DROPIN = DROPIN_DIR + '/restart.conf'
DROPIN_BODY = """[Unit]
# 启动失败（比如那一刻 DNS 抽风）不要放弃，一直重试
StartLimitIntervalSec=0

[Service]
Restart=on-failure
RestartSec=5s
"""

CRON = '/etc/cron.d/nginx-watch'
CRON_BODY = """# nginx 挂了就拉起来（5 分钟一次），配合 systemd 的 Restart 双保险
*/5 * * * * root systemctl is-active --quiet nginx || systemctl restart nginx >/dev/null 2>&1
"""


def main():
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(HOST, username=USER, password=PWD, timeout=20)
    sftp = c.open_sftp()
    try:
        sftp.stat(DROPIN_DIR)
    except IOError:
        sftp.mkdir(DROPIN_DIR)
    with sftp.open(DROPIN, 'w') as f:
        f.write(DROPIN_BODY)
    with sftp.open(CRON, 'w') as f:
        f.write(CRON_BODY)
    sftp.chmod(CRON, 0o644)
    sftp.close()

    cmds = [
        'systemctl daemon-reload && systemctl restart nginx && sleep 2 && systemctl is-active nginx',
        'systemctl show nginx -p Restart -p RestartUSec',
        'cat ' + CRON,
        'ls -l /etc/letsencrypt/live/tinayi.com/ 2>/dev/null | head -5',
        'openssl x509 -enddate -noout -in /etc/letsencrypt/live/tinayi.com/fullchain.pem',
        'systemctl list-timers | grep -i certbot || true',
        'systemctl is-active tinayi-upload 2>/dev/null; ss -lntp | grep 8099 | head -2',
    ]
    for cmd in cmds:
        i, o, e = c.exec_command(cmd, timeout=40)
        print('###', cmd)
        print(o.read().decode('utf-8', 'replace').rstrip())
        err = e.read().decode('utf-8', 'replace').rstrip()
        if err:
            print('[err]', err)
    c.close()


if __name__ == '__main__':
    main()
