# CRM 当前状态审计

> 审计用途：为 `01_project-goal-boundary.md`、`02_project-specification.md`、`03_acceptance-criteria.md` 提供当前事实基线。  
> 审计来源：当前代码、D 盘版本/架构/决策日志、`.qoder/repowiki/zh/content` 全量压缩审计。  
> 审计原则：以当前代码和版本事实为准；repowiki 作为历史索引，不直接作为当前事实源。

## 1. 事实标注规则

后续所有规划和执行按以下三类标注事实：

- `代码已确认`：已在当前代码、迁移、路由、服务、package、版本文件中确认。
- `文档设计，代码落地未确认`：repowiki 或历史文档有描述，但当前代码未确认完整落地。
- `已过期/不可直接迁移`：版本、接口、表、功能、部署或规则与当前代码不一致，不能直接作为事实。

## 2. 当前技术栈事实

### 2.1 前端

状态：`代码已确认`

- Vite SPA。
- React + TypeScript。
- TailwindCSS v4。
- Framer Motion。
- Recharts。
- lucide-react。
- 当前 `package.json` 显示 React 19、Vite 8、TypeScript 6；部分文档仍写 React 18，属于版本不一致。
- 当前未引入 TanStack Query。
- 当前前端主体集中在 `src/App.tsx`，约 2511 行；`src/pages/WeeklyPage.tsx` 已独立存在。

状态：`文档设计，代码落地未确认`

- 后续计划进行全量前端重组，并引入 TanStack Query 管理服务端状态。
- 该重组属于高风险 P1/P0 后动作，不得越过安全、数据、构建和核心链路 P0。

### 2.2 后端

状态：`代码已确认`

- Node.js。
- Express 4。
- CommonJS。
- routes/services/middleware/config 分层。
- `/api/health` 返回当前服务状态、版本和核心计数。

### 2.3 数据库

状态：`代码已确认`

- SQLite 文件库。
- `better-sqlite3`。
- WAL 和外键。
- 迁移由 `server/db/migrate.js` 顺序执行。
- 当前迁移已演进至 `017_year_aware_labels.js`。

### 2.4 AI服务

状态：`代码已确认`

- OpenAI-compatible Provider。
- AI配置来自 `ai_system_state`。
- 默认 DeepSeek 兼容端点。
- 未配置 API Key 时走 disabled provider。
- AI教练、周报总结、每日记录提取、周报反思、客户策略分析已接真实 Provider 链路。

### 2.5 部署

状态：`代码已确认`

- Vite 构建产物 `dist/`。
- Express API。
- SQLite 数据库。
- 生产按 Nginx/systemd/HTTPS 方案承载。

状态：`文档设计，代码落地未确认`

- CDN。
- 对象存储。
- 负载均衡。
- 多实例部署。

## 3. 核心业务模块事实

### 3.1 战情/仪表盘

状态：`代码已确认`

- 有 `dashboard` Tab。
- 展示 KPI、年度目标、客户数、待办、营收、Pipeline 概览。

当前判断：

- 更像统计面板。
- 尚未形成完整“今日作战入口”。

### 3.2 客户

状态：`代码已确认`

- 客户 CRUD。
- 联系人 CRUD。
- 客户详情弹窗。
- 客户上下文接口。
- 客户作战笔记。
- AI 策略建议。
- 客户记忆面板。

当前判断：

- 客户详情仍偏资料弹窗。
- 作战笔记当前更接近 `notes` + AI 策略联动。
- AI 客户策略当前会直接更新 `customers.talk_strategy`，后续应改为草稿确认写入。

### 3.3 商机

状态：`代码已确认`

- `pipeline_stages` 支持 6 阶段。
- 支持创建、更新、阶段推进、Win/Lost/Restore。
- 支持丢失原因。
- 已有 `expected_close_date`、`status_description` 字段。
- 当前商机业务主表仍为 `pipeline_stages`，当前 API 体系仍为 `/api/pipeline`。

当前风险：

- 商机删除为物理删除，和历史复盘原则不一致。
- `server/routes/pipeline.js` 删除路径在删除后使用未定义 `id` 和已删除记录，可能导致删除接口 500。
- 前端未把预计关闭、状态说明作为核心商机推进信息。

状态：`文档设计，代码落地未确认`

- 后续计划新增 `opportunities` 主表和商机独立页面。
- 后续计划一次性替换旧 `/api/pipeline` 体系，不保留长期兼容。
- 后续计划迁移完成并核数后删除旧 `pipeline_stages`。
- 以上属于高风险 P1/P0 后动作，必须先完成数据库备份、迁移前后核数和回退方案。

### 3.4 待办/速记

状态：`代码已确认`

- 待办 CRUD。
- 待办状态筛选。
- 待办客户关联。
- 速记写入 `notes`。
- 速记可通过 `memoryLogger.note` 写入客户域 `meeting`。
- 当前 `todos` 未确认已有三类分类字段。

当前风险：

- 待办路由引入记忆日志能力，但创建、完成、删除未一致调用 `memoryLogger`。
- 内部事务、行政事务、个人复盘缺少明确分类。

状态：`文档设计，代码落地未确认`

- 后续第一版只新增三类分类：客户跟进、内部事务、个人复盘。
- 本轮不做提醒、重复任务、复杂优先级等完整任务系统。

### 3.5 周报

状态：`代码已确认`

- 周报、重点、行动项、每日记录。
- 当前周/下周自动维护。
- 跨周同步。
- AI 总结。
- 每日记录智能提取。
- 多轮 AI 反思。
- 结束反思写入销售域和成长域。

当前风险：

- AI 反思提问质量依赖 Prompt 和轮次控制，尚未形成“素材候选池 -> 发散 -> 深挖 -> 收敛”的稳定控制流。
- 周报相关操作的 `memoryLogger` 覆盖不完整。

### 3.6 AI中枢

状态：`代码已确认`

- AI 配置。
- 连接测试。
- 手动写入记忆。
- 四域记忆池。
- Provider 预设。
- `/api/ai/config` 当前通过服务层返回 `apiKeyMasked`，但仍需以后续验收确认不会泄露完整 Key。

当前判断：

- 更像工程配置控制台。
- 销售 AI 控制台属性不足。

状态：`文档设计，代码落地未确认`

- 后续升级为销售 AI 控制台 + 记忆审计入口。
- 本轮不做完整 AI 工作台，不把客户策略、周报反思、AI教练全部集中到一个新工作台。

### 3.7 AI记忆/审计

状态：`代码已确认`

- 后端有 `/api/memories` 查询、创建、更新、软归档、统计、未关联审核、批量操作。
- 后端有 `/api/ai/audit` 四域统计。
- 前端 `api.ts` 有未关联审核 API 封装。
- `ai_memories`、`ai_source_files`、`ai_import_jobs`、`ai_memory_links` 已存在。

状态：`文档设计，代码落地未确认`

- repowiki 中描述有独立 AI 记忆审核导航页，但当前 App 导航未确认完整落地。

当前风险：

- `/api/memories/:id` 是软归档。
- `/api/ai/memory/:id` 和 `/api/ai/memory-pool/batch` 存在物理删除语义。
- 纠错链路缺少显式 `corrects memory_id`。

## 4. AI记忆系统专项审计

### 4.1 四域

状态：`代码已确认`

- 客户域 `customer`：
  - `customer_profile`
  - `relationship`
  - `project`
  - `risk`
  - `competitor`
  - `meeting`
- 销售域 `sales`：
  - `strategy`
  - `decision`
  - `sales_data`
  - `todo_context`
  - `weekly`
- 成长域 `growth`：
  - `insight`
  - `strategy_plan`
  - `coach`
  - `learning`
  - `market`
- AI域 `ai`：
  - `archive_raw`
  - `system_memory`

### 4.2 四层

状态：`代码已确认`

- L1 业务事实层：来自 `customers`、`contacts`、`pipeline_stages`、`todos`、`notes`、`weekly_*`。
- L2 记忆层：`ai_memories` 中长期记忆，主要覆盖客户域、销售域、部分 AI 域。
- L3 洞察层：`insight`、`coach`、`learning`、`market`、`system_memory`。
- L4 战略层：`strategy_plan`。

状态：`文档设计，代码落地未确认`

- L4 战略层读取链路存在，但完整产生、维护、使用机制不完整。

### 4.3 写入流向

状态：`代码已确认`

- 历史种子：`009_seed_ai_memories.js` 从客户、联系人、商机、notes 等业务表初始化记忆。
- 自动日志：`memoryLogger` 在部分客户、联系人、商机、速记、周报动作后写入 `ai_memories`。
- 客户策略：客户作战笔记和 AI 策略可写入客户域 `meeting` 和销售域 `strategy`。
- AI教练反馈：写入成长域 `coach`。
- 周报反思结论：写入销售域 `weekly` 和成长域 `insight`。
- 手动记忆：AI中枢可手动写入。

当前缺口：

- 待办创建/完成/删除写入覆盖不完整。
- 周报重点、每日记录、行动项变更写入覆盖不完整。
- 商机恢复/删除写入覆盖不完整。
- AI 写入前的确认和纠错机制不够明确。

### 4.4 读取/上下文构建流向

状态：`代码已确认`

- `memoryRouter` 根据客户ID、客户名、行业、关键词、标签选择记忆池。
- `contextBuilder.buildContextQuery` 聚合：
  - `facts`
  - `memories`
  - `insights`
  - `strategy`
  - `meta`
- 客户详情上下文走 `/api/customers/:id/context`。
- 通用上下文走 `/api/context/query`。
- `archive_raw` 默认排除，除非查询原始、归档或全部。

当前缺口：

- 默认过滤主要排除 `is_archived=1`。
- 尚未明确排除错误、被修正、低可信记忆。
- `ai_query_log` 多数路径未完整使用。

### 4.5 审核/纠错/归档能力

状态：`代码已确认`

- 未关联记忆查询。
- 关联客户。
- 标记无需关联。
- 归档并记录原因。
- 批量操作。
- 统计汇总。

当前缺口：

- 缺少显式纠错链路。
- 缺少“修正版记忆纠正哪条旧记忆”的结构。
- 物理删除和软归档接口语义不统一。

## 5. repowiki 与当前代码不一致

| 项目 | 当前判断 | 处理方式 |
| --- | --- | --- |
| repowiki 多处版本 V26.06.13 | `已过期/不可直接迁移` | 以 `VERSION.md` 和 `/api/health` 的 V26.07.01 为准 |
| `ARCHITECTURE.md` 标注 V26.06.17 | `已过期/需核对` | 作为架构参考，不作为版本事实 |
| 文档混用 React 18/19 | `已过期/需核对` | 以 `package.json` 为准 |
| README 引用 | `不可作为事实源` | 后续文档不使用 README |
| AI disabled/预留描述 | `部分过期` | 当前 AI Provider 已接入，但多 Agent/战略中心仍预留 |
| 独立 AI 记忆审核导航 | `文档设计，代码落地未确认` | 后续作为 P1/P2 设计，不写成已落地 |
| 软删除原则 | `部分未落地` | 进入 P0 数据保护和后续开发规格 |
| CORS 白名单/鉴权/RBAC | `文档建议，代码落地不足` | CORS 和写接口保护进入 P0；RBAC 不作为本轮目标 |
| CDN/对象存储/负载均衡 | `文档设计，代码落地未确认` | 不写成当前部署事实 |

## 6. P0 风险清单

- 明文生产凭据风险：必须扫描仓库、文档、规则、部署脚本。
- CORS 当前可能未实际使用配置白名单。
- 当前 `server/index.js` 使用 `app.use(cors())`，属于上线前必须收紧的裸放风险。
- 写接口无最小访问保护。
- 当前未确认存在统一鉴权或 `ADMIN_TOKEN` 写接口保护。
- 生产数据库可能被本地库覆盖。
- 删除语义不统一，核心历史可能物理删除。
- `/api/memories` 与 `/api/ai/memory-pool` 删除/归档语义冲突。
- `server/routes/pipeline.js` 删除路径潜在 500。
- 待办/周报 `memoryLogger` 覆盖不完整，影响 AI 长期记忆可信度。
- AI 记忆类型和四域归属若错配，会污染上下文。
- AI 配置若泄露完整 Key，禁止上线。
- 用户已选择 `Nginx Basic Auth + 后端写接口 ADMIN_TOKEN` 作为第一版访问保护目标，当前代码未落地。
- AI 洞察、客户策略、周报反思写入长期记忆前必须可见确认或展示写入明细，当前仍需后续代码验收确认。

## 7. P1 优化清单

- 战情总览升级为“KPI置顶 + 今日作战队列 + 行动清单兜底”。
- 客户详情完整重做为“客户作战室 + 客户资料库”。
- 新增 `customer_battle_notes`，原 `notes` 保留为速记和历史资料。
- 商机升级为独立页面。
- 新增 `opportunities` 主表并迁移旧 `pipeline_stages` 数据，迁移核数后删除旧表。
- 新增 `opportunity_activities` 类型的商机时间线。
- 待办/速记增加三类分类：客户跟进、内部事务、个人复盘；第一版不做完整任务系统。
- 周报改为四源素材汇总和三阶段 AI 反思。
- AI中枢升级为销售 AI 控制台。
- 建立 AI 记忆审核入口或恢复审核视图。
- 统一删除/归档/纠错链路。
- 前端全量重组并引入 TanStack Query；该事项属于高风险 P1/P0 后动作。

## 8. P2 优化清单

- 一键本地验收脚本。
- API smoke。
- 记忆类型归属检查。
- 敏感信息扫描。
- Playwright 主链路点验。
- 移动端可用性截图检查。
- 产品/竞品/行业知识拆为 Codex skills references。
- 多 Agent 协同实际化。
- `App.tsx`、`WeeklyPage.tsx` 按模块分段拆分。

## 9. 可迁移素材

可迁移来源：

- `.qoder/rules`
- `.qoder/agents`
- `.qoder/skills`
- `.qoder/repowiki/zh/content`
- D 盘版本、架构、决策日志

可迁移内容：

- 仍有效的工程规则。
- 仍有效的验收流程。
- 仍有效的销售作战方法。
- 仍有效的 AI 记忆四域四层说明。
- 产品、竞品、行业、话术、案例知识。

不可迁移内容：

- 明文凭据。
- 过期版本号。
- 错误禁令。
- 未经代码确认的“已落地”描述。
- `.cursor` 内容。
- README 中的历史测试说明。
- 禁止接入真实 AI 等已过期禁令。
- 禁止重构现有业务等与本轮大版本目标冲突的旧规则。
- 未脱敏的生产服务器信息、私密路径、完整生产操作命令。

### 9.1 Codex skills 迁移结果

状态：`代码已确认`

已创建全局 Codex skills，位置为 `C:\Users\tt\.codex\skills`：

- `crm-spec-planner`
- `crm-sales-operator`
- `crm-acceptance-checker`
- `crm-release-guard`
- `crm-memory-auditor`

迁移原则和清洗记录见 `docs/harness/05_codex-skills-migration.md`。

状态：`文档设计，代码落地未确认`

- 产品/竞品/行业/话术/案例 detailed references 尚未迁移。
- 后续如需迁移销售知识，应进入第二轮独立规格，不与 P0 工程改造混做。

## 10. 后续执行建议

1. 先完成 Harness 文档包刷新和 Codex skills 第一版迁移。
2. 基于本审计创建分段开发队列。
3. 第一段开发优先处理 P0：安全、数据、删除语义、构建和核心链路。
4. 第二段开发处理客户作战和商机推进。
5. 第三段开发处理周报复盘、AI中枢、AI记忆审计。
6. 后续如需迁移产品/竞品/行业/话术知识，先补充第二轮 skills references 规格。
7. 每段开发后必须运行构建、接口检查和人工主链路点验。

## 11. Phase 1 P0 实施记录（2026-07-15）

状态：`代码已确认`

本阶段已在 `codex/crm-major-refactor` 分支完成第一批 P0 安全与数据保护改造，尚未提交，后续不得进入 Phase 2 前端重构，直到本节遗留项处理完毕或明确纳入下一阶段。

### 11.1 已落地内容

- CORS 从 `app.use(cors())` 改为 `cors(config.CORS_OPTIONS)`：
  - 默认仅允许本地开发 Origin。
  - 支持 `CORS_ORIGIN` 逗号分隔白名单。
  - `NODE_ENV=production` 且未配置 `CORS_ORIGIN` 时后端启动失败。
- 新增写接口保护：
  - 文件：`server/middleware/writeProtection.js`。
  - 保护方法：`POST`、`PUT`、`PATCH`、`DELETE`。
  - `REQUIRE_ADMIN_TOKEN=true` 或生产环境时启用。
  - 支持 `X-Admin-Token` 和 `Authorization: Bearer <token>`。
  - 后端未配置 `ADMIN_TOKEN` 时写接口失败关闭。
- 前端统一写请求 token 注入：
  - 文件：`src/lib/api.ts`。
  - 来源：`localStorage.crm-admin-token` 或 `VITE_ADMIN_TOKEN`。
  - 读请求不强制 token。
- 本地数据库路径统一：
  - `server/database.js` 改为读取 `server/config/index.js` 的 `DB_PATH`。
  - `DB_PATH` 可由环境变量覆盖，降低部署覆盖生产库风险。
- 核心业务表新增软归档字段：
  - 迁移：`server/db/migrations/018_p0_archive_guards.js`。
  - 表：`customers`、`contacts`、`pipeline_stages`、`todos`、`notes`、`invest_items`。
  - 字段：`is_archived`、`archived_at`、`archive_reason`。
- 核心删除语义改造：
  - 客户、联系人、商机、待办、速记、投资项删除改为归档。
  - 客户归档会同步归档其联系人、商机、待办、速记。
  - 默认列表、详情、上下文查询过滤归档记录。
- 修复 `server/routes/pipeline.js` 删除路径：
  - 删除前读取原始记录。
  - 不再引用未定义 `id` 和 `formatItem`。
  - 删除改为归档并写入 memoryLogger。
- AI 记忆删除/归档语义统一：
  - `/api/memories/:id` 保持软归档。
  - `/api/ai/memory/:id` 改为软归档。
  - `/api/ai/memory-pool/batch` 改为批量软归档，返回 `archived` 和 `deleted: 0`。
  - `/api/ai/memory-pool` 行查询与 total 均过滤 `is_archived = 0`。
- AI 记忆类型校验：
  - `memoryService.createMemory`、`memoryService.updateMemory` 校验 `memoryTypes.js` 合法类型。
  - `/api/ai/memory` 手动写入校验合法类型。
- AI 配置脱敏确认：
  - `/api/ai/config` 未返回完整 `apiKey` 字段，仅返回 `apiKeyMasked`。
- 敏感信息清理：
  - `deploy_server.py`、`import_to_server.py` 不再硬编码服务器地址、root 用户和密码。
  - `ARCHITECTURE.md`、`VERSION.md` 中生产服务器地址已脱敏为占位说明。
  - `.env.example` 仅保留占位变量。
  - 前端 API Key placeholder 改为非 key 形态。

### 11.2 验证结果

状态：`代码已确认`

- `node --check`：
  - `server/config/index.js`
  - `server/database.js`
  - `server/index.js`
  - `server/middleware/writeProtection.js`
  - `server/routes/customers.js`
  - `server/routes/pipeline.js`
  - `server/routes/todos.js`
  - `server/routes/notes.js`
  - `server/routes/investItems.js`
  - `server/routes/ai.js`
  - `server/services/contextBuilder.js`
  - `server/services/memoryService.js`
  - `server/db/migrations/018_p0_archive_guards.js`
  - 结果：通过。
- 数据库迁移：
  - `018_p0_archive_guards.js` 已在本地 `data/crm.db` 应用。
  - 当前 schema version：18。
- 构建：
  - 命令：`npm.cmd run build`。
  - 结果：通过。
  - 备注：Vite 报告主 chunk 超过 500KB，属于后续前端拆分阶段处理项。
- Lint：
  - 命令：`npm.cmd run lint`。
  - 结果：失败。
  - 失败集中在既有 `src/App.tsx`、`src/pages/WeeklyPage.tsx`、`src/lib/api.ts` 的 `any`、未使用变量、React hook 规则、空 block 等历史基线问题；本阶段未把 lint 作为已通过项。
- 后端启动与 health：
  - 临时启动后端成功。
  - `/api/health` 返回 `status: ok`、`version: V26.07.01`。
- 写接口保护：
  - `GET /api/health` 无 token 成功。
  - `POST /api/todos` 无 token 返回 401。
  - `POST /api/todos` 错 token 返回 401。
  - `POST /api/todos` 正确 token 成功创建本地测试待办。
  - `DELETE /api/todos/:id` 正确 token 返回 `{ success: true, archived: true }`。
- CORS：
  - `Origin: http://localhost:5173` 返回 `Access-Control-Allow-Origin: http://localhost:5173`。
  - 非白名单 Origin 被拒绝并记录 `Not allowed by CORS`。
- AI 配置：
  - `/api/ai/config` 返回 `hasApiKey` 和 `apiKeyMasked`。
  - 响应对象不存在完整 `apiKey` 字段。
- AI 记忆归档：
  - 本地创建 `验收测试-AI记忆`。
  - `/api/ai/memory/:id` 删除返回 `archived: true`、`deleted: 0`。
  - DB 行保留，`is_archived = 1`，`review_status = archived`。
- 敏感信息扫描：
  - 排除 `.env`、`.cursor`、`data/`、`dist/`、`node_modules/` 后，旧服务器 IP、旧密码、完整 `sk-` key 模式、AKIA 模式均无命中。

### 11.3 遗留风险

状态：`代码已确认`

- `npm run lint` 仍失败，虽然属于历史基线，但上线前硬验收文档仍要求 lint 通过或形成明确豁免。本分支后续应在 Phase 2 前端重组时系统处理。
- `weekly.js` 中仍存在物理删除：
  - 替换周重点时删除旧 `weekly_focuses`。
  - 同步下周计划时删除并重建 `weekly_focuses`。
  - 删除周行动项时物理删除 `weekly_actions`。
  - 当前判断：这些属于数组替换/派生同步语义，不是客户、商机、待办、记忆等核心历史删除；但后续周报复盘阶段应改成归档或重写为有审计的替换语义。
- 历史迁移 `013_fix_w24_weekly.js`、`014_fix_weekly_all.js` 仍包含物理删除，用于历史数据修复。后续若需要生产重放迁移，必须先备份并确认不会重复破坏当前数据。
- 本地测试曾通过 PowerShell 写入中文 JSON，初始文本显示为问号；已按 ID 修正为 `验收测试-` 前缀并保持归档。后续接口验收如需中文写入，应使用 UTF-8 明确编码请求体。
- 生产 Basic Auth 不在代码内实现，仍需部署侧配置并在发布前由 `crm-release-guard` 验证。
- 尚未执行线上只读 smoke，也未进行任何生产操作。
