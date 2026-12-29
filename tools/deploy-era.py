import paramiko

host = '43.103.55.5'; user = 'root'; pwd = '<TINAYI_PASS>'
c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(host, username=user, password=pwd, timeout=30)
sftp = c.open_sftp()

files = ['index.html', 'era.html', 'main.js', 'member.css']
for f in files:
    local = 'handover/site/' + f
    remote = '/var/www/tinayi/' + f
    sftp.put(local, remote)
    print('已上传', f)

sftp.close()
# 校验文件存在
stdin, stdout, stderr = c.exec_command('ls -la /var/www/tinayi/era.html /var/www/tinayi/main.js /var/www/tinayi/member.css && echo OK')
print(stdout.read().decode())
c.close()
print('完成')
