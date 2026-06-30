---
name: crm-deploy
description: CRM系统一键部署到阿里云服务器。构建前端、SSH上传、重启服务、冒烟测试。当用户提到部署、deploy、发布到服务器、更新线上、推到服务器时使用。
---

# CRM 一键部署

将本地 CRM 项目部署到阿里云生产服务器。

## 前置条件

- 本地项目路径：`C:\Users\tt\Desktop\react-vite`
- Python 可用（Windows 用 `py`，不是 `python`）
- paramiko 已安装（`pip install paramiko`）
- `.env` 已配置（OSS_KEY_ID / OSS_KEY_SECRET）

## 部署流程

### Step 0: 安全预检

检查暂存区是否包含硬编码密钥；确认 `.env` 不在 git 跟踪中。

### Step 1: 构建前端

```bash
cd C:\Users\tt\Desktop\react-vite
npm run build
```

预期：dist/index.html + dist/assets/ 生成成功。

### Step 2: 执行部署脚本

```bash
py deploy_server.py
```

脚本自动完成：构建、SSH 上传、数据库备份、npm install、nginx/systemd 配置。

### Step 3: 冒烟测试

```
GET https://crm.kirihuang.com/api/health
GET https://crm.kirihuang.com/api/memories/stats/summary
GET https://crm.kirihuang.com/api/memories/unlinked?limit=2
```

检查项：
1. `version` 为当前版本号
2. `status` 为 `"ok"`
3. 客户/记忆数量与预期一致

## 服务器信息

- 域名：https://crm.kirihuang.com（39.96.40.142）
- systemd：crm-server，端口 3001
- 远程路径：/opt/crm/

## 常见问题

- better-sqlite3 编译失败 → 服务器 `npm rebuild`
- 数据库被覆盖 → 部署脚本自动备份到 /opt/crm/data/backups/
