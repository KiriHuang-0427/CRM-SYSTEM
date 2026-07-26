# 版本发布详细流程

严格按顺序执行以下步骤。

## 1. 确定版本号

读取 VERSION.md 中当前版本，在同一月份内递增序号：
- V26.06.08 → V26.06.09
- 跨月（6月→7月）：V26.07.01

## 2. 更新 VERSION.md

- 修改"当前版本"行：`**V{新版本}** — {版本描述}`
- 在日志表**顶部**新增一行：版本号 | 日期 | 变更摘要 | 备注

## 3. 更新 server/index.js 版本号

搜索并替换 **2 处**：
- health 端点：`version: 'V{新版本}'`
- 启动日志：`Version: V{新版本}`

## 4. 更新 ARCHITECTURE.md（如有架构变更）

修改文档头版本号和日期，更新相关章节。

## 5. 构建前端

```bash
cd C:\Users\tt\Desktop\react-vite
npm run build
```

## 6. 部署到服务器

```bash
py deploy_server.py
```

脚本自动完成：
- 连接服务器 SSH（root@39.96.40.142:22）
- 备份服务器数据库到 /opt/crm/data/backups/
- 上传 dist/ 和 server/ 到 /opt/crm/
- npm install + rebuild better-sqlite3（Linux native 模块）
- 配置 nginx + certbot SSL + 重启 crm-server systemd 服务

## 7. Git 提交 + 标签

```powershell
& "C:\Program Files\Git\bin\git.exe" add <所有变更文件>
& "C:\Program Files\Git\bin\git.exe" commit -m "V{版本}: {变更摘要}"
& "C:\Program Files\Git\bin\git.exe" tag V{版本}
```

## 8. KB 同步

```powershell
Copy-Item "C:\Users\tt\Desktop\react-vite\VERSION.md" "D:\知识库创建\08_CRM系统\VERSION.md" -Force
Copy-Item "C:\Users\tt\Desktop\react-vite\ARCHITECTURE.md" "D:\知识库创建\08_CRM系统\ARCHITECTURE.md" -Force
```

## 9. 更新决策日志

目标文件：`D:\知识库创建\00_会话决策日志\决策日志.md`

**⚠ 编码安全规范（严禁违反）：**

该文件为 UTF-8 with BOM 编码。**严禁** PowerShell 字符串操作，**必须**用 Node.js 脚本（`.cjs`）：

```javascript
// fix_log.cjs
const fs = require('fs');
const filePath = 'D:\\知识库创建\\00_会话决策日志\\决策日志.md';
const content = fs.readFileSync(filePath, 'utf8');
// 插入新条目...
fs.writeFileSync(filePath, newContent, 'utf8');
```

执行 `node fix_log.cjs`，完成后删除临时脚本。

**决策日志条目模板：**

```markdown
### {版本描述}（V{版本}）

**背景：** {为什么做这个版本}

**变更内容：**
- {具体变更1}

**修改文件清单：**

| 文件 | 变更类型 | 说明 |
|------|----------|------|
| ... | 修改 | ... |

---
```

## 10. 推送到远程仓库

```powershell
& "C:\Program Files\Git\bin\git.exe" push
& "C:\Program Files\Git\bin\git.exe" push --tags
```

推送前建议执行 `git-secret-scan` Skill 做安全检查。
