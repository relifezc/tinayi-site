"""修 nginx：把 /sb/ 的 Supabase 反代改成变量 + resolver，避免启动时依赖 DNS。

2026-11-05 06:32，服务器上 nginx 重启时 DNS 解不出 supabase.co，
proxy_pass 里那个写死的域名导致 nginx 启动失败，整站 80/443 全部不可用。
"""
import paramiko
import sys

HOST = '43.103.55.5'
USER = 'root'
PWD = '1365047758@zc'
CONF = '/etc/nginx/sites-available/tinayi'

OLD = """    # Supabase 反代：国内直连 supabase.co 被墙，统一走这里
    location /sb/ {
        proxy_pass https://rslmvoocyvaufddstijy.supabase.co/;
        proxy_ssl_server_name on;
        proxy_set_header Host rslmvoocyvaufddstijy.supabase.co;"""

NEW = """    # Supabase 反代：国内直连 supabase.co 被墙，统一走这里。
    #
    # 这里必须「变量 + resolver」，不能把域名直接写进 proxy_pass：
    # 写死域名时 nginx 在启动那一刻就要解析它，DNS 一抽风就 ExecStartPre 失败、
    # 整站 80/443 全挂（2026-11-05 06:32 就是这么挂的，挂了 14 小时）。
    # 用变量后解析推迟到每次请求，启动不再依赖 DNS。
    resolver 223.5.5.5 119.29.29.29 ipv6=off valid=60s;
    resolver_timeout 5s;
    set $supabase_host rslmvoocyvaufddstijy.supabase.co;

    location /sb/ {
        rewrite ^/sb/(.*)$ /$1 break;
        proxy_pass https://$supabase_host$uri$is_args$args;
        proxy_ssl_server_name on;
        proxy_ssl_name $supabase_host;
        proxy_set_header Host $supabase_host;"""


def main():
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(HOST, username=USER, password=PWD, timeout=20)

    sftp = c.open_sftp()
    with sftp.open(CONF, 'r') as f:
        src = f.read().decode('utf-8')
    if NEW.split('\n')[0] in src or 'set $supabase_host' in src:
        print('已经改过了，跳过')
    else:
        if OLD not in src:
            print('!! 没匹配到原始片段，中止')
            sys.exit(1)
        out = src.replace(OLD, NEW)
        backup = CONF + '.bak.' + __import__('datetime').datetime.now().strftime('%Y%m%d-%H%M%S')
        with sftp.open(backup, 'w') as f:
            f.write(src)
        with sftp.open(CONF, 'w') as f:
            f.write(out)
        print('已写入，备份：', backup)
    sftp.close()

    for cmd in ['nginx -t 2>&1', 'systemctl reload nginx && sleep 1 && systemctl is-active nginx']:
        i, o, e = c.exec_command(cmd, timeout=40)
        print('###', cmd)
        print(o.read().decode('utf-8', 'replace').rstrip())
        print(e.read().decode('utf-8', 'replace').rstrip())
    c.close()


if __name__ == '__main__':
    main()
