"""
Sales CRM v7 — 全栈部署到阿里云轻量服务器
用法: py deploy_server.py
自动完成: 构建前端 → 上传 dist/ + server/ → 安装依赖 → 配置 nginx → 重启服务

服务器信息通过环境变量提供，不在代码中保存生产地址或凭据。
"""

import io
import json
import os
import shlex
import subprocess
import sys
import tarfile
import time

# Windows 终端 UTF-8 支持
if sys.platform == 'win32':
    os.system('chcp 65001 >nul 2>&1')
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

# ===== 服务器配置 =====
SERVER_HOST = os.environ.get('CRM_SERVER_HOST', '')
SERVER_USER = os.environ.get('CRM_SERVER_USER', '')
SERVER_PASS = os.environ.get('CRM_SERVER_PASS', '')
SERVER_PORT = int(os.environ.get('CRM_SERVER_PORT', '22'))
SSH_KNOWN_HOSTS = os.environ.get('CRM_SSH_KNOWN_HOSTS', '')
ALLOW_PRODUCTION_DEPLOY = os.environ.get('CRM_ALLOW_PRODUCTION_DEPLOY', '').lower() == 'true'
PUBLIC_HOST = os.environ.get('CRM_PUBLIC_HOST', '')
CERTBOT_EMAIL = os.environ.get('CRM_CERTBOT_EMAIL', '')
ADMIN_TOKEN = os.environ.get('CRM_ADMIN_TOKEN', '')
BASIC_AUTH_USER = os.environ.get('CRM_BASIC_AUTH_USER', '')
BASIC_AUTH_HASH = os.environ.get('CRM_BASIC_AUTH_HASH', '')
CORS_ORIGIN = os.environ.get('CRM_CORS_ORIGIN', f'https://{PUBLIC_HOST}' if PUBLIC_HOST else '')

required_config = {
    'CRM_SERVER_HOST': SERVER_HOST,
    'CRM_SERVER_USER': SERVER_USER,
    'CRM_SERVER_PASS': SERVER_PASS,
    'CRM_SSH_KNOWN_HOSTS': SSH_KNOWN_HOSTS,
    'CRM_PUBLIC_HOST': PUBLIC_HOST,
    'CRM_CERTBOT_EMAIL': CERTBOT_EMAIL,
    'CRM_ADMIN_TOKEN': ADMIN_TOKEN,
    'CRM_BASIC_AUTH_USER': BASIC_AUTH_USER,
    'CRM_BASIC_AUTH_HASH': BASIC_AUTH_HASH,
    'CRM_CORS_ORIGIN': CORS_ORIGIN,
}
missing_config = [name for name, value in required_config.items() if not value]

if not ALLOW_PRODUCTION_DEPLOY:
    print('错误: 生产部署需要显式设置 CRM_ALLOW_PRODUCTION_DEPLOY=true')
    sys.exit(1)

if missing_config:
    print(f'错误: 缺少生产部署环境变量: {", ".join(missing_config)}')
    sys.exit(1)

if not os.path.isfile(SSH_KNOWN_HOSTS):
    print('错误: CRM_SSH_KNOWN_HOSTS 必须指向存在的 known_hosts 文件')
    sys.exit(1)

for config_name, config_value in required_config.items():
    if '\n' in config_value or '\r' in config_value:
        print(f'错误: {config_name} 不允许包含换行符')
        sys.exit(1)

# 部署路径
REMOTE_BASE   = '/opt/crm'
REMOTE_DIST   = f'{REMOTE_BASE}/dist'
REMOTE_SERVER = f'{REMOTE_BASE}/server'
REMOTE_DATA   = f'{REMOTE_BASE}/data'
REMOTE_BACKUPS = f'{REMOTE_DATA}/backups'
REMOTE_ENV_FILE = '/etc/crm/crm.env'
REMOTE_HTPASSWD = '/etc/nginx/.htpasswd-crm'
REMOTE_ADMIN_HEADER = '/etc/nginx/snippets/crm-admin-token.conf'

# Node.js 服务端口
NODE_PORT = 3001

# 项目路径
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DIST_DIR   = os.path.join(SCRIPT_DIR, 'dist')
SERVER_DIR = os.path.join(SCRIPT_DIR, 'server')


def step(n, total, msg):
    print(f'\n  [{n}/{total}] {msg}')


def run_release_gate():
    """发布门禁：lint + smoke 必须通过才允许继续部署"""
    print('  运行发布门禁检查...')

    # Gate 1: ESLint
    print('    [1/2] ESLint...')
    lint_result = subprocess.run(
        'npm run lint',
        cwd=SCRIPT_DIR,
        capture_output=True, text=True,
        shell=True,
        encoding='utf-8', errors='replace'
    )
    if lint_result.returncode != 0:
        print(f'  ✗ Lint 失败，部署已阻止:\n{lint_result.stdout or ""}\n{lint_result.stderr or ""}')
        sys.exit(1)
    print('    ✓ Lint 通过')

    # Gate 2: Smoke test (goal-closure)
    print('    [2/2] smoke:goal-closure...')
    smoke_result = subprocess.run(
        'npm run smoke:goal-closure',
        cwd=SERVER_DIR,
        capture_output=True, text=True,
        shell=True,
        encoding='utf-8', errors='replace'
    )
    if smoke_result.returncode != 0:
        print(f'  ✗ Smoke 测试失败，部署已阻止:\n{smoke_result.stdout or ""}\n{smoke_result.stderr or ""}')
        sys.exit(1)
    print('    ✓ Smoke 通过')

    print('  发布门禁全部通过!\n')


def build_frontend():
    """执行 Vite 构建"""
    print('  正在构建前端...')
    result = subprocess.run(
        'npm run build',
        cwd=SCRIPT_DIR,
        capture_output=True, text=True,
        shell=True,
        encoding='utf-8', errors='replace'
    )
    if result.returncode != 0:
        print(f'  构建失败:\n{result.stderr or ""}')
        sys.exit(1)
    if result.stdout:
        for line in result.stdout.split('\n'):
            if 'built in' in line or 'dist/' in line:
                print(f'    {line.strip()}')
    print('  前端构建完成!')


def create_tarball(source_dir, arcname):
    """将目录打包为 tar.gz 以便传输"""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w:gz') as tar:
        tar.add(source_dir, arcname=arcname)
    buf.seek(0)
    return buf


def deploy():
    """SSH 部署到服务器"""
    import paramiko

    print(f'  连接服务器 {SERVER_HOST}...')
    ssh = paramiko.SSHClient()
    ssh.load_host_keys(SSH_KNOWN_HOSTS)
    ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
    ssh.connect(SERVER_HOST, port=SERVER_PORT, username=SERVER_USER, password=SERVER_PASS, timeout=30)
    sftp = ssh.open_sftp()
    print('  连接成功!')

    def run_cmd(cmd, desc=''):
        if desc:
            print(f'    {desc}')
        stdin, stdout, stderr = ssh.exec_command(cmd, timeout=120)
        out = stdout.read().decode('utf-8', errors='replace').strip()
        err = stderr.read().decode('utf-8', errors='replace').strip()
        exit_code = stdout.channel.recv_exit_status()
        if exit_code != 0 and err:
            print(f'    [WARN] {err[:200]}')
        return exit_code, out

    def run_required(cmd, desc=''):
        exit_code, out = run_cmd(cmd, desc)
        if exit_code != 0:
            raise RuntimeError(f'远程命令失败: {desc or cmd}')
        return out

    def write_remote_file(remote_path, content, mode):
        with sftp.open(remote_path, 'w') as remote_file:
            remote_file.write(content)
        sftp.chmod(remote_path, mode)

    def environment_line(name, value):
        escaped = value.replace('\\', '\\\\').replace('"', '\\"')
        return f'{name}="{escaped}"'

    def nginx_quoted(value):
        escaped = value.replace('\\', '\\\\').replace('$', '\\$').replace('"', '\\"')
        return f'"{escaped}"'

    # ── 1. 创建远程目录结构 ──
    run_required(
        f'mkdir -p {REMOTE_BASE} {REMOTE_DIST} {REMOTE_SERVER} {REMOTE_DATA} {REMOTE_BACKUPS} /etc/crm',
        '创建远程目录...',
    )

    # ── 2. 备份现有数据库 ──
    backup_path = f'{REMOTE_BACKUPS}/crm_pre_deploy_{time.strftime("%Y%m%d_%H%M%S")}.db'
    backup_js = f"""
const Database = require('better-sqlite3');
const source = new Database({json.dumps(f'{REMOTE_DATA}/crm.db')});
source.backup({json.dumps(backup_path)}).then(() => {{
  const backup = new Database({json.dumps(backup_path)}, {{ readonly: true }});
  const integrity = backup.pragma('integrity_check', {{ simple: true }});
  backup.close();
  source.close();
  if (integrity !== 'ok') throw new Error(`Backup integrity check failed: ${{integrity}}`);
  console.log(integrity);
}}).catch(error => {{ console.error(error); process.exit(1); }});
""".strip()
    backup_command = (
        f'if test -f {REMOTE_DATA}/crm.db; then '
        f'cd {REMOTE_SERVER} && node -e {shlex.quote(backup_js)}; '
        "else echo 'first-deploy-no-database'; fi"
    )
    run_required(backup_command, '创建并校验 SQLite 一致性备份...')

    # ── 3. 上传前端 dist ──
    print('    上传前端文件...')
    # 先清理旧的 dist 文件 (保留 data/)
    run_required(f'rm -rf {REMOTE_DIST}/*')

    dist_tar = create_tarball(DIST_DIR, 'dist')
    sftp.putfo(dist_tar, f'{REMOTE_BASE}/dist.tar.gz')
    run_required(f'cd {REMOTE_BASE} && tar xzf dist.tar.gz && rm dist.tar.gz', '解压前端文件...')

    # ── 4. 上传后端 server ──
    print('    上传后端文件...')
    server_tar = create_tarball(SERVER_DIR, 'server')
    sftp.putfo(server_tar, f'{REMOTE_BASE}/server.tar.gz')
    run_required(f'cd {REMOTE_BASE} && tar xzf server.tar.gz && rm server.tar.gz', '解压后端文件...')

    # ── 5. 安装后端依赖 + 重新编译 native modules ──
    run_required(f'cd {REMOTE_SERVER} && npm install --omit=dev',
                 '安装后端依赖...')
    run_required(f'cd {REMOTE_SERVER} && npm rebuild better-sqlite3',
                 '重新编译 better-sqlite3 (Linux native)...')

    # ── 6. 配置 nginx 反向代理 ──
    # 基础 HTTP 配置（certbot 会自动添加 SSL 和重定向）
    nginx_conf = f"""server {{
    listen 80;
    server_name {PUBLIC_HOST};

    # gzip 压缩
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript image/svg+xml;
    gzip_min_length 1000;

    # API 请求代理到 Node.js
    location /api/ {{
        auth_basic "CRM";
        auth_basic_user_file {REMOTE_HTPASSWD};
        include {REMOTE_ADMIN_HEADER};
        proxy_pass http://127.0.0.1:{NODE_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }}

    # 前端静态文件由 Node.js 直接服务 (SPA fallback)
    location / {{
        auth_basic "CRM";
        auth_basic_user_file {REMOTE_HTPASSWD};
        proxy_pass http://127.0.0.1:{NODE_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }}
}}
"""
    admin_header = f'proxy_set_header X-Admin-Token {nginx_quoted(ADMIN_TOKEN)};\n'
    write_remote_file(REMOTE_HTPASSWD, f'{BASIC_AUTH_USER}:{BASIC_AUTH_HASH}\n', 0o640)
    run_required(f'chown root:www-data {REMOTE_HTPASSWD} && chmod 640 {REMOTE_HTPASSWD}',
                 '配置 Basic Auth 密码文件权限...')
    write_remote_file(REMOTE_ADMIN_HEADER, admin_header, 0o600)
    write_remote_file('/etc/nginx/sites-available/crm', nginx_conf, 0o644)
    run_required('ln -sf /etc/nginx/sites-available/crm /etc/nginx/sites-enabled/crm',
                 '配置 nginx...')
    run_required('rm -f /etc/nginx/sites-enabled/default')

    # 测试 nginx 配置
    run_required('nginx -t 2>&1', '测试 nginx 配置...')
    print('    nginx 配置测试通过')

    # ── 7. 配置 systemd 服务 ──
    systemd_service = f"""[Unit]
Description=Sales CRM v7 API Server
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory={REMOTE_SERVER}
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=5
Environment=PORT={NODE_PORT}
Environment=NODE_ENV=production
EnvironmentFile={REMOTE_ENV_FILE}
StandardOutput=append:{REMOTE_BASE}/server.log
StandardError=append:{REMOTE_BASE}/error.log

[Install]
WantedBy=multi-user.target
"""
    environment_file = '\n'.join([
        environment_line('PORT', str(NODE_PORT)),
        environment_line('NODE_ENV', 'production'),
        environment_line('HOST', '127.0.0.1'),
        environment_line('DB_PATH', f'{REMOTE_DATA}/crm.db'),
        environment_line('CORS_ORIGIN', CORS_ORIGIN),
        environment_line('REQUIRE_ADMIN_TOKEN', 'true'),
        environment_line('ADMIN_TOKEN', ADMIN_TOKEN),
    ]) + '\n'
    write_remote_file(REMOTE_ENV_FILE, environment_file, 0o600)
    write_remote_file('/etc/systemd/system/crm-server.service', systemd_service, 0o644)

    run_required('systemctl daemon-reload', '配置 systemd 服务...')
    run_required('systemctl enable crm-server')
    run_required('systemctl restart crm-server', '启动 CRM 服务...')
    run_required('systemctl reload nginx', '重载 nginx...')

    # ── 7.5. 确保 HTTPS 证书生效 ──
    certbot_command = (
        f'certbot --nginx -d {shlex.quote(PUBLIC_HOST)} --non-interactive --agree-tos '
        f'--email {shlex.quote(CERTBOT_EMAIL)} --redirect'
    )
    run_required(certbot_command, 'certbot SSL 证书...')
    run_required('systemctl reload nginx', '重载 nginx (SSL)...')

    # ── 8. 验证服务状态 ──
    time.sleep(2)
    exit_code, out = run_cmd('systemctl is-active crm-server')
    if out.strip() == 'active':
        print('    CRM 服务运行正常!')
    else:
        print(f'    [ERROR] CRM 服务状态: {out}')
        _, log = run_cmd(f'tail -20 {REMOTE_BASE}/error.log')
        if log:
            print(f'    最近错误日志:\n{log[:500]}')
        raise RuntimeError('CRM 服务未进入 active 状态')

    # 测试 API
    exit_code, out = run_cmd(f'curl -s http://127.0.0.1:{NODE_PORT}/api/health')
    if out and '"status":"ok"' in out:
        print(f'    API 健康检查通过: {out[:100]}')
    else:
        raise RuntimeError(f'API 健康检查失败: {out[:200]}')

    _, external_status = run_cmd(
        f"curl -sk -o /dev/null -w '%{{http_code}}' https://{shlex.quote(PUBLIC_HOST)}/"
    )
    if external_status.strip() != '401':
        raise RuntimeError(f'Basic Auth 验收失败，未认证状态码为 {external_status!r}')
    print('    Basic Auth 未认证访问返回 401')

    sftp.close()
    ssh.close()
    print('  部署完成!')


if __name__ == '__main__':
    print()
    print('  ════════════════════════════════════════════')
    print('    Sales CRM v7 — 全栈部署 (阿里云服务器)')
    print('  ════════════════════════════════════════════')
    print(f'    目标: {SERVER_USER}@{SERVER_HOST}')
    print(f'    路径: {REMOTE_BASE}')
    print()

    step(1, 3, '发布门禁检查')
    run_release_gate()

    step(2, 3, '构建前端')
    build_frontend()

    step(3, 3, '部署到服务器')
    deploy()

    print()
    print('  ════════════════════════════════════════════')
    print(f'    HTTPS:  https://{PUBLIC_HOST}')
    print(f'    API:    https://{PUBLIC_HOST}/api/health')
    print('  ════════════════════════════════════════════')
    print()
