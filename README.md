# 西门子 OEM 销售 CRM

> 南京区域个人销售 CRM · 当前版本 **V26.07.06** · 线上 https://crm.kirihuang.com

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

# 构建与测试
npm run build
npm test
```

## 部署

```bash
py deploy_server.py
```

部署脚本内置双门禁（ESLint + goal-closure smoke），门禁不通过不会上传。

## 文档

| 文件 | 说明 |
|------|------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | 系统架构、API、数据表 |
| [VERSION.md](VERSION.md) | 版本记录 |
| `docs/harness/` | Harness 验收文档与截图证据 |
| `.qoder/rules/` | Qoder 项目规则（crm-development / role / structured-workflow） |

## 7 个页面模块

仪表盘 · 客户管理 · 商机管道 · 竞品分析 · AI 教练 · 周报 · AI 中枢

前端按 `src/features/` 分模块（dashboard/customers/pipeline/competitive/coach/weekly 在 features 或 pages 内），路由由 `src/routing/appRoutes.ts` 定义，布局壳在 `src/layout/`。

## 知识库（D 盘）

- 决策日志：`D:\知识库创建\00_会话决策日志\决策日志.md`
- 客户档案：`D:\知识库创建\06_客户追踪\`
- 架构同步：`D:\知识库创建\08_CRM系统\`
