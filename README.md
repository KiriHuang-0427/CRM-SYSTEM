# 西门子 OEM 销售 CRM

> 南京区域个人销售 CRM · 当前版本 **V26.06.16** · 线上 https://crm.kirihuang.com

全栈：React 19 + TypeScript 6 + TailwindCSS v4 + Vite 8（前端）+ Express + better-sqlite3（后端）+ SQLite

## 本地开发

```bash
# 安装依赖
npm install
cd server && npm install

# 前端（5173）
npx vite

# 后端（3001）
cd server && node index.js

# 构建
npm run build
```

## 部署

```bash
py deploy_server.py
```

## 文档

| 文件 | 说明 |
|------|------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | 系统架构、API、数据表 |
| [VERSION.md](VERSION.md) | 版本记录 |
| `.cursorrules` | Cursor 项目规则（always apply） |
| `.cursor/rules/` | Cursor 规则（.mdc） |
| `.cursor/skills/` | Cursor Agent Skills |

## Cursor 迁移说明（2026-06-28）

原 Qoder 配置已迁移至 Cursor 标准目录：

```
.cursor/
├── rules/
│   └── crm-development.mdc    ← 从 .qoder/rules/ 迁移
└── skills/
    ├── crm-deploy/              ← 一键部署
    ├── crm-version-release/     ← 版本发布流程
    └── siemens-oem-sales-kb/    ← 销售协作主 skill + 参考文档
```

`.qoder/` 目录保留作历史对照，新会话请使用 `.cursor/` 下的配置。

## 知识库（D 盘）

- 决策日志：`D:\知识库创建\00_会话决策日志\决策日志.md`
- 架构同步：`D:\知识库创建\08_CRM系统\`

## 8 个页面模块

仪表盘 · 客户管理 · 商机管道 · 竞品分析 · 精力分配 · AI 教练 · 周报 · AI 记忆审核

（App.tsx 内 useState 切换 Tab，无路由库）
