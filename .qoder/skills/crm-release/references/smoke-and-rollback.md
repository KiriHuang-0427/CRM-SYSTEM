# 冒烟测试与回退

部署完成后立即执行冒烟测试，确认服务正常。

## 冒烟测试端点

### 1. 健康检查

```
GET https://crm.kirihuang.com/api/health
```
→ `version` 字段为当前版本号，`status` 为 `"ok"`

### 2. 记忆数据完整性

```
GET https://crm.kirihuang.com/api/memories/stats/summary
```
→ `totalActive` 记忆数量正确，`byReviewStatus` 审核分布合理

### 3. 审核端点可用

```
GET https://crm.kirihuang.com/api/memories/unlinked?limit=2
```
→ 返回未关联记忆列表，分页参数正确

## 回退方案

### 常见问题

| 问题 | 原因 | 解决方式 |
|------|------|----------|
| better-sqlite3 编译失败 | Linux native 模块需重编译 | 服务器自动 `npm rebuild`，仍失败需 SSH 登录手动处理 |
| 端口占用 | 进程异常退出 | `systemctl restart crm-server` |
| 数据库被覆盖 | 部署覆盖了生产数据 | 部署脚本自动备份，恢复用 `cp backup.db crm.db` |

### 数据库回退

部署脚本每次部署前自动备份到 `/opt/crm/data/backups/`，回退步骤：

```bash
# SSH 登录服务器
ssh root@39.96.40.142

# 停止服务
systemctl stop crm-server

# 恢复数据库
cd /opt/crm/data
cp backups/crm-{timestamp}.db crm.db

# 重启服务
systemctl start crm-server
```

### 代码回退

```powershell
# 本地回退到上一版本
& "C:\Program Files\Git\bin\git.exe" revert HEAD
# 重新构建部署
npm run build
py deploy_server.py
```

## 服务器信息

- IP：39.96.40.142 / 域名：crm.kirihuang.com（HTTPS, Let's Encrypt）
- OS：Ubuntu 24.04
- Nginx：443 → proxy_pass → localhost:3001
- Node.js：20，端口 3001
- systemd 服务：crm-server
- 远程路径：/opt/crm/
