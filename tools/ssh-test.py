import paramiko
host = '43.103.55.5'
user = 'root'
pwd = '<TINAYI_PASS>'
c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
    c.connect(host, username=user, password=pwd, timeout=20)
    stdin, stdout, stderr = c.exec_command('uname -a && whoami && cat /etc/os-release | head -2')
    print(stdout.read().decode())
    print('ERR:', stderr.read().decode())
    c.close()
    print('LOGIN OK')
except Exception as e:
    print('FAILED:', repr(e))
