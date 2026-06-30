---
name: crm-version-release
description: CRM系统完整版本发布流程。包含版本号递增、文件更新、构建、部署、Git提交标签、知识库同步、决策日志更新。当用户提到新版本、发版、version release、版本发布时使用。
---

# CRM 版本发布全流程

## 版本号规则

- 格式：`V{年}.{月}.{序号}`
- 当前最新：读取 VERSION.md
- 月份必须为实际日历月；序号递增不跳号

## 执行步骤（严格按顺序）

### 1. 确定版本号

读取 VERSION.md，同月递增序号；跨月从 `.01` 开始。

### 2. 更新 VERSION.md

- 修改「当前版本」行
- 日志表顶部新增一行

### 3. 更新 server/index.js（2 处）

- health 端点 `version`
- 启动日志 `Version`

### 4. 更新 ARCHITECTURE.md（如有架构变更）

### 5. 构建

```bash
npm run build
```

### 6. 部署

```bash
py deploy_server.py
```

### 7. 冒烟测试

```
GET https://crm.kirihuang.com/api/health
GET https://crm.kirihuang.com/api/memories/stats/summary
GET https://crm.kirihuang.com/api/memories/unlinked?limit=2
```

### 8. Git 提交 + 标签（用户明确要求时）

```bash
git add --all -- . ':!nul'
git commit -m "V{版本}: {变更摘要}"
git tag V{版本}
```

### 9. KB 同步

```powershell
Copy-Item "C:\Users\tt\Desktop\react-vite\VERSION.md" "D:\知识库创建\08_CRM系统\VERSION.md" -Force
Copy-Item "C:\Users\tt\Desktop\react-vite\ARCHITECTURE.md" "D:\知识库创建\08_CRM系统\ARCHITECTURE.md" -Force
```

### 10. 更新决策日志

目标：`D:\知识库创建\00_会话决策日志\决策日志.md`

**编码安全：** 必须用 Node.js 脚本以 UTF-8 读写，禁止 PowerShell Set-Content 直接写入（会乱码）。

```javascript
// fix_log.cjs
const fs = require('fs');
const filePath = 'D:\\知识库创建\\00_会话决策日志\\决策日志.md';
const content = fs.readFileSync(filePath, 'utf8');
// 在最新条目之前插入新条目
fs.writeFileSync(filePath, newContent, 'utf8');
```

### 11. 推送远程（用户明确要求时）

## 完成后报告

- 版本号、health 响应、记忆数量、Git hash/tag、KB 同步状态
