# -*- coding: utf-8 -*-
"""部署图片上传服务：/opt/club-upload/app.py + systemd + nginx 反代"""
import paramiko, os, textwrap

HOST, USER, PWD = '43.103.55.5', 'root', '<TINAYI_PASS>'
LOCAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'upload-service', 'app.py')

NGINX_SNIPPET = r'''
    # 用户投稿图片直传本机磁盘（Supabase 只留账号与文字）
    location /api/upload {
        client_max_body_size 13m;
        proxy_pass http://127.0.0.1:8099;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_http_version 1.1;
        proxy_read_timeout 120s;
    }
'''

UNIT = '''[Unit]
Description=Club image upload service (tinayi.com)
After=network.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 /opt/club-upload/app.py
Restart=always
RestartSec=3
User=root
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
'''

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(HOST, username=USER, password=PWD, timeout=30)
s = c.open_sftp()

def run(cmd, timeout=120):
    i, o, e = c.exec_command(cmd, timeout=timeout)
    return o.read().decode() + e.read().decode()

run('mkdir -p /opt/club-upload /var/www/tinayi/uploads')
s.put(LOCAL, '/opt/club-upload/app.py')
print('upload app.py ok')

# nginx 配置：找到 listen 443 的 server 块，插入 location
conf_files = run("ls /etc/nginx/sites-enabled/ 2>/dev/null || ls /etc/nginx/conf.d/").split()
print('nginx conf:', conf_files)
target = None
for f in conf_files:
    path = '/etc/nginx/sites-enabled/' + f
    txt = run('cat %s 2>/dev/null' % path)
    if not txt:
        path = '/etc/nginx/conf.d/' + f
        txt = run('cat %s 2>/dev/null' % path)
    if 'tinayi.com' in txt and 'location /' in txt and 'proxy_pass http://127.0.0.1:8099' not in txt:
        target = (path, txt)
        break

if target:
    path, txt = target
    injected = txt.replace('    location / {', NGINX_SNIPPET + '\n    location / {', 1)
    if injected == txt:
        injected = txt.replace('location / {', NGINX_SNIPPET + '\n    location / {', 1)
    backup = path + '.bak-' + time.strftime('%Y%m%d%H%M') if (time := __import__('time')) else path + '.bak'
    run('cp %s %s' % (path, backup))
    with s.open(path, 'w') as fh:
        fh.write(injected)
    print('nginx patched:', path)
else:
    print('!! 没找到需要打补丁的 nginx 配置，请手动确认')

with s.open('/etc/systemd/system/club-upload.service', 'w') as fh:
    fh.write(UNIT)
print('systemd unit written')

print(run('systemctl daemon-reload && systemctl enable --now club-upload && sleep 1 && systemctl is-active club-upload'))
print(run('ss -lntp | grep 8099 || true'))
print(run('nginx -t && systemctl reload nginx'))
print(run('mkdir -p /var/www/tinayi/uploads && chown -R www-data:www-data /var/www/tinayi/uploads && curl -s localhost:8099/health'))

s.close()
c.close()
print('=== done ===')
