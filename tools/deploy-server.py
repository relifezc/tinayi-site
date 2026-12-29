import paramiko, sys, time

host = '43.103.55.5'; user = 'root'; pwd = '<TINAYI_PASS>'

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(host, username=user, password=pwd, timeout=30)

def run(cmd, timeout=180):
    stdin, stdout, stderr = c.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode()
    err = stderr.read().decode()
    code = stdout.channel.recv_exit_status()
    return code, out, err

# 1. 安装 nginx
print('=== [1/4] 安装 Nginx ===', flush=True)
code, out, err = run('apt-get update -y >/dev/null 2>&1 && DEBIAN_FRONTEND=noninteractive apt-get install -y nginx >/dev/null 2>&1; echo DONE', timeout=300)
print('nginx 安装:', 'OK' if 'DONE' in out else ('code %s %s' % (code, err[-200:])), flush=True)

# 2. 建目录 + 上传
print('=== [2/4] 上传站点（124MB，稍等）===', flush=True)
run('mkdir -p /var/www/tinayi')
sftp = c.open_sftp()
t0 = time.time()
sftp.put('deploy/site.tar.gz', '/tmp/site.tar.gz')
print('  上传耗时 %.0fs' % (time.time()-t0), flush=True)
sftp.close()
code, out, err = run('tar xzf /tmp/site.tar.gz -C /var/www/tinayi --strip-components=1 && echo EXTRACTED && du -sh /var/www/tinayi', timeout=180)
print('  解压:', out.strip().split('\n')[-1] if 'EXTRACTED' in out else err[-200:], flush=True)

# 3. 写 nginx 配置
print('=== [3/4] 配置 Nginx ===', flush=True)
nginx_conf = """server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name tinayi.com www.tinayi.com;

    root /var/www/tinayi;
    index index.html;

    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }
    location / {
        try_files $uri $uri/ =404;
    }

    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;
}
"""
sftp = c.open_sftp()
with sftp.open('/etc/nginx/sites-available/tinayi', 'w') as f:
    f.write(nginx_conf)
sftp.close()
code, out, err = run('rm -f /etc/nginx/sites-enabled/default && ln -sf /etc/nginx/sites-available/tinayi /etc/nginx/sites-enabled/tinayi && nginx -t 2>&1 && systemctl reload nginx && echo RELOADED', timeout=60)
print('  nginx 配置:', 'OK' if 'RELOADED' in out else ('%s' % (out[-300:] + err[-200:])), flush=True)

# 4. 验证
print('=== [4/4] 验证 ===', flush=True)
code, out, err = run('curl -s -H "Host: tinayi.com" http://127.0.0.1/ | head -c 200; echo; echo "HTTP $(curl -s -o /dev/null -w "%{http_code}" -H "Host: tinayi.com" http://127.0.0.1/)"', timeout=30)
print(out, flush=True)

c.close()
print('=== 全部完成 ===', flush=True)
