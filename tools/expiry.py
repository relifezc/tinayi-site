"""到期检查：域名、服务器、HTTPS 证书。

  python tools/expiry.py          # 打印剩余天数，有 <=15 天的退出码为 1
  python tools/expiry.py -v       # 顺带打印查询过程

设计上不依赖任何 API 密钥：
  - 域名：走 Verisign 的 RDAP（公开、无需鉴权），失败则退回 expiry.json 里登记的日期
  - 证书：直接拨 tinayi.com:443 读证书的 notAfter
  - 服务器：阿里云不开放查询，只能手工登记在 expiry.json
"""

import datetime
import json
import os
import smtplib
import socket
import ssl
import sys
import urllib.request
from email.header import Header
from email.mime.text import MIMEText

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONF = os.path.join(ROOT, 'tools', 'expiry.json')
HOST = 'tinayi.com'


def log(msg, verbose):
    if verbose:
        print('   · %s' % msg)


def domain_expiry(verbose):
    """RDAP 查 .com 域名到期时间，返回 (date|None, 来源说明)。"""
    url = 'https://rdap.verisign.com/com/v1/domain/%s' % HOST
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'tinayi-expiry-check'})
        with urllib.request.urlopen(req, timeout=25) as r:
            data = json.load(r)
        for ev in data.get('events', []):
            if ev.get('eventAction') == 'expiration':
                raw = ev.get('eventDate', '')
                return datetime.date.fromisoformat(raw[:10]), 'RDAP 实时查询'
        log('RDAP 里没有 expiration 字段', verbose)
    except Exception as e:
        log('RDAP 查询失败（%s），改用登记值' % e, verbose)
    return None, ''


def cert_expiry(verbose):
    """直连 443 读证书到期日。"""
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((HOST, 443), timeout=15) as sock:
            with ctx.wrap_socket(sock, server_hostname=HOST) as ss:
                raw = ss.getpeercert().get('notAfter')
        return datetime.datetime.strptime(raw, '%b %d %H:%M:%S %Y %Z').date(), 'TLS 握手读取'
    except Exception as e:
        log('证书读取失败（%s）' % e, verbose)
        return None, ''


SECRET = os.path.join(ROOT, 'tools', '.mail-secret.json')


def mail_credential():
    """发信凭据：优先环境变量，其次 tools/.mail-secret.json（已加入 .gitignore）。

    文件格式：{"user": "1365047758@qq.com", "pass": "QQ邮箱的SMTP授权码"}
    """
    user = os.environ.get('TINAYI_SMTP_USER')
    pwd = os.environ.get('TINAYI_SMTP_PASS')
    if user and pwd:
        return user, pwd
    if os.path.exists(SECRET):
        try:
            with open(SECRET, encoding='utf-8') as f:
                d = json.load(f)
            if d.get('user') and d.get('pass'):
                return d['user'], d['pass']
        except Exception:
            pass
    return None, None


def send_mail(to_addr, subject, body, verbose=False):
    user, pwd = mail_credential()
    if not user:
        log('没有发信凭据，跳过邮件', verbose)
        return False
    msg = MIMEText(body, 'plain', 'utf-8')
    msg['Subject'] = Header(subject, 'utf-8')
    msg['From'] = user
    msg['To'] = to_addr
    try:
        with smtplib.SMTP_SSL('smtp.qq.com', 465, timeout=30) as smtp:
            smtp.login(user, pwd)
            smtp.sendmail(user, [to_addr], msg.as_string())
        return True
    except Exception as e:
        print('  邮件发送失败：%s' % e)
        return False


def parse_date(value):
    if not value:
        return None
    try:
        return datetime.date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def main():
    verbose = '-v' in sys.argv or '--verbose' in sys.argv
    with open(CONF, encoding='utf-8') as f:
        conf = json.load(f)

    warn_days = int(conf.get('warnDays', 15))
    today = datetime.date.today()
    rows = []
    problems = []

    items = conf.get('items', {})

    # 域名
    d = items.get('domain', {})
    if d.get('autoQuery'):
        live, src = domain_expiry(verbose)
        if live:
            d = dict(d, expires=live.isoformat(), _src=src)
    rows.append(('domain', d))

    # 服务器
    rows.append(('server', items.get('server', {})))

    # 证书
    s = items.get('ssl', {})
    if s.get('autoQuery'):
        live, src = cert_expiry(verbose)
        if live:
            s = dict(s, expires=live.isoformat(), _src=src)
    rows.append(('ssl', s))

    print('到期检查 · %s\n' % datetime.datetime.now().strftime('%Y-%m-%d %H:%M'))
    report_lines = []
    for key, item in rows:
        label = item.get('label') or key
        expires = parse_date(item.get('expires'))
        src = item.get('_src', '登记值')
        if not expires:
            print('  %-34s %s' % (label, '未登记 ⚠'))
            problems.append('%s 的到期日还没登记' % label)
            continue
        left = (expires - today).days
        if left < 0:
            flag, status = '已过期 ✗', '已过期 %d 天' % (-left)
            problems.append('%s 已经过期 %d 天！' % (label, -left))
        elif left <= warn_days:
            flag, status = '即将到期 ⚠', '还剩 %d 天' % left
            problems.append('%s 还剩 %d 天到期' % (label, left))
        elif left <= 45:
            flag, status = '留意', '还剩 %d 天' % left
        else:
            flag, status = '正常', '还剩 %d 天' % left
        line = '%-30s %s  %s' % (label, expires.isoformat(), status)
        print('  %-34s %-9s %s（%s，%s）' % (label, expires.isoformat(), status, flag, src))
        report_lines.append(line)

    print()
    if problems:
        print('需要处理：')
        for p in problems:
            print('  ! %s' % p)

        to_addr = conf.get('mailTo', '')
        if to_addr:
            subject = '【天翼社团站】到期提醒：%s' % '、'.join(p.split(' 的')[0] for p in problems)
            body = '\n'.join([
                '这几项快到 / 已经过期了，去处理一下：',
                '',
            ] + ['· ' + p for p in problems] + [
                '',
                '明细：',
            ] + ['  %s' % line for line in report_lines] + [
                '',
                '处理入口：',
                '  域名 / 服务器 → 阿里云控制台 → 费用中心 → 续费管理',
                '  证书 → 一般会自动续，若失败在服务器执行 certbot renew',
                '',
                '（这封邮件由 tools/expiry.py 自动发出）',
            ])
            if send_mail(to_addr, subject, body, verbose):
                print('已发送提醒邮件 → %s' % to_addr)
        return 1
    print('都在 %d 天窗口之外，暂时不用管。' % warn_days)
    return 0


if __name__ == '__main__':
    sys.exit(main())
