"""
V26.06.07 任务A — 服务器历史资料生产导入
将本地 D:\知识库创建\06_客户追踪 上传到服务器并执行导入脚本
"""
import json
import os
import shlex
import sys
import time

if sys.platform == 'win32':
    os.system('chcp 65001 >nul 2>&1')
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

# ===== 服务器配置 =====
# 生产地址和凭据必须由环境变量提供，不写入仓库。
SERVER_HOST = os.environ.get('CRM_SERVER_HOST', '')
SERVER_USER = os.environ.get('CRM_SERVER_USER', '')
SERVER_PASS = os.environ.get('CRM_SERVER_PASS', '')
SERVER_PORT = int(os.environ.get('CRM_SERVER_PORT', '22'))
SSH_KNOWN_HOSTS = os.environ.get('CRM_SSH_KNOWN_HOSTS', '')
ALLOW_PRODUCTION_IMPORT = os.environ.get('CRM_ALLOW_PRODUCTION_IMPORT', '').lower() == 'true'

if not ALLOW_PRODUCTION_IMPORT:
    print('错误: 生产导入需要显式设置 CRM_ALLOW_PRODUCTION_IMPORT=true')
    sys.exit(1)

if not SERVER_HOST or not SERVER_USER or not SERVER_PASS or not SSH_KNOWN_HOSTS:
    print('错误: 请设置 CRM_SERVER_HOST、CRM_SERVER_USER、CRM_SERVER_PASS、CRM_SSH_KNOWN_HOSTS 环境变量')
    sys.exit(1)

if not os.path.isfile(SSH_KNOWN_HOSTS):
    print('错误: CRM_SSH_KNOWN_HOSTS 必须指向存在的 known_hosts 文件')
    sys.exit(1)

REMOTE_BASE = '/opt/crm'
REMOTE_IMPORTS = f'{REMOTE_BASE}/imports'
REMOTE_ARCHIVE = f'{REMOTE_IMPORTS}/customer_archive'
REMOTE_DATA = f'{REMOTE_BASE}/data'
REMOTE_BACKUPS = f'{REMOTE_DATA}/backups'
REMOTE_SERVER = f'{REMOTE_BASE}/server'

# 本地路径
ARCHIVE_SOURCE = os.environ.get('CRM_ARCHIVE_SOURCE', r'D:\知识库创建\06_客户追踪')
ZIP_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'customer_archive.zip')


def run_ssh(ssh, cmd, show=True, required=False):
    """执行远程命令并返回输出"""
    stdin, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    exit_code = stdout.channel.recv_exit_status()
    if show and out:
        for line in out.split('\n'):
            print(f'    {line}')
    if err:
        for line in err.split('\n'):
            if line.strip():
                print(f'    [stderr] {line}')
    if required and exit_code != 0:
        raise RuntimeError(f'远程命令失败: {cmd}')
    return out, err


def run_required(ssh, cmd, show=True):
    return run_ssh(ssh, cmd, show=show, required=True)


def main():
    import paramiko

    print('=' * 50)
    print('  V26.06.07 任务A — 服务器历史资料生产导入')
    print('=' * 50)

    # ── Step 1: 压缩本地历史资料 ──
    print('\n  [1/8] 压缩本地历史资料')
    print(f'    源目录: {ARCHIVE_SOURCE}')

    if not os.path.isdir(ARCHIVE_SOURCE):
        print(f'    错误: 源目录不存在!')
        sys.exit(1)

    # 使用 Python zipfile 压缩
    import zipfile
    file_count = 0
    with zipfile.ZipFile(ZIP_PATH, 'w', zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(ARCHIVE_SOURCE):
            for f in files:
                full_path = os.path.join(root, f)
                arc_name = os.path.relpath(full_path, ARCHIVE_SOURCE)
                zf.write(full_path, arc_name)
                file_count += 1

    zip_size = os.path.getsize(ZIP_PATH)
    print(f'    压缩完成: {file_count} 个文件, {zip_size / 1024:.1f} KB')
    print(f'    ZIP路径: {ZIP_PATH}')

    # ── Step 2: 连接服务器 ──
    print('\n  [2/8] 连接服务器')
    ssh = paramiko.SSHClient()
    ssh.load_host_keys(SSH_KNOWN_HOSTS)
    ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
    ssh.connect(SERVER_HOST, port=SERVER_PORT, username=SERVER_USER, password=SERVER_PASS, timeout=30)
    print(f'    连接成功: {SERVER_USER}@{SERVER_HOST}')

    # ── Step 3: 创建服务器目录 ──
    print('\n  [3/8] 创建服务器目录')
    run_required(ssh, f'mkdir -p {REMOTE_IMPORTS} {REMOTE_ARCHIVE} {REMOTE_BACKUPS}')
    print(f'    {REMOTE_IMPORTS}')
    print(f'    {REMOTE_ARCHIVE}')
    print(f'    {REMOTE_BACKUPS}')

    # ── Step 4: 上传 ZIP ──
    print('\n  [4/8] 上传 ZIP 到服务器')
    remote_zip = f'{REMOTE_IMPORTS}/customer_archive.zip'
    sftp = ssh.open_sftp()
    sftp.put(ZIP_PATH, remote_zip)
    sftp.close()
    remote_size = run_required(ssh, f'stat -c %s {remote_zip}', show=False)[0]
    print(f'    上传完成: {int(remote_size) / 1024:.1f} KB')

    # ── Step 5: 解压 ──
    print('\n  [5/8] 解压历史资料')
    # 确保 unzip 可用
    run_required(ssh, 'command -v unzip >/dev/null || (apt-get update && apt-get install -y unzip)', show=False)
    out, _ = run_required(ssh, f'unzip -o {remote_zip} -d {REMOTE_ARCHIVE}')
    # 统计解压文件数
    extracted, _ = run_required(ssh, f'find {REMOTE_ARCHIVE} -type f | wc -l', show=False)
    print(f'    解压文件数: {extracted}')

    # ── Step 6: 备份数据库 ──
    print('\n  [6/8] 备份生产数据库')
    ts = time.strftime('%Y%m%d_%H%M%S')
    backup_path = f'{REMOTE_BACKUPS}/crm_before_archive_import_{ts}.db'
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
    run_required(ssh, f'cd {REMOTE_SERVER} && node -e {shlex.quote(backup_js)}', show=False)
    print(f'    备份路径: {backup_path}')
    backup_size, _ = run_required(ssh, f'stat -c %s {backup_path}', show=False)
    print(f'    备份大小: {int(backup_size) / 1024:.1f} KB')

    # ── Step 7: 执行导入 ──
    print('\n  [7/8] 执行服务器导入脚本')
    run_required(ssh, f'cd {REMOTE_BASE} && node server/scripts/import-archive-to-memories.js "{REMOTE_ARCHIVE}"')

    # ── Step 8: 幂等验证 + API 检查 ──
    print('\n  [8/8] 幂等验证')
    print('  ── 第一次导入后统计 ──')
    stats_js = f"""
const db = require('better-sqlite3')({json.dumps(f'{REMOTE_DATA}/crm.db')}, {{ readonly: true }});
const counts = {{
  memories: db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count,
  source_files: db.prepare('SELECT COUNT(*) AS count FROM ai_source_files').get().count,
  import_jobs: db.prepare('SELECT COUNT(*) AS count FROM ai_import_jobs').get().count,
}};
db.close();
console.log(JSON.stringify(counts));
""".strip()
    out1, _ = run_required(ssh, f'cd {REMOTE_SERVER} && node -e {shlex.quote(stats_js)}', show=True)
    first_counts = json.loads(out1)

    print('\n  ── 二次执行（幂等验证）──')
    run_required(ssh, f'cd {REMOTE_BASE} && node server/scripts/import-archive-to-memories.js "{REMOTE_ARCHIVE}"')

    out2, _ = run_required(ssh, f'cd {REMOTE_SERVER} && node -e {shlex.quote(stats_js)}', show=True)
    second_counts = json.loads(out2)
    if first_counts['memories'] != second_counts['memories']:
        raise RuntimeError('Import idempotency verification failed: memory count changed on second import')
    if first_counts['source_files'] != second_counts['source_files']:
        raise RuntimeError('Import idempotency verification failed: source-file count changed on second import')

    # API 检查
    print('\n  ── API 检查 ──')
    run_required(ssh, 'curl -fsS http://127.0.0.1:3001/api/health')
    run_required(ssh, 'curl -fsS http://127.0.0.1:3001/api/memories/stats/summary')

    ssh.close()

    # 清理本地 zip
    os.remove(ZIP_PATH)

    print('\n' + '=' * 50)
    print('  任务A 完成!')
    print('=' * 50)


if __name__ == '__main__':
    main()
