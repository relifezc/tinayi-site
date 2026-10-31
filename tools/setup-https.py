import paramiko, time

host = '43.103.55.5'; user = 'root'; pwd = '1365047758@zc'
c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(host, username=user, password=pwd, timeout=30)

def run(cmd, timeout=300):
    stdin, stdout, stderr = c.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode()
    err = stderr.read().decode()
    code = stdout.channel.recv_exit_status()
    return code, out, err

print('=== [1/2] 安装 certbot ===', flush=True)
code, out, err = run('DEBIAN_FRONTEND=noninteractive apt-get install -y certbot python3-certbot-nginx >/dev/null 2>&1; echo DONE', timeout=300)
print('  certbot 安装:', 'OK' if 'DONE' in out else ('code %s %s' % (code, err[-300:])), flush=True)

print('=== [2/2] 申请并安装证书 ===', flush=True)
code, out, err = run('certbot --nginx -d tinayi.com -d www.tinayi.com --non-interactive --agree-tos -m 1365047758@qq.com --redirect 2>&1', timeout=300)
print('--- certbot 输出 ---', flush=True)
print(out[-1500:], flush=True)
if err:
    print('--- stderr ---', flush=True)
    print(err[-500:], flush=True)

c.close()
print('=== 完成 ===', flush=True)
