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
- 当前已引入 TanStack Query。
- 当前前端主体仍以 `src/App.tsx` 作为总入口，但各主业务页已经拆分到 `src/features/*` 与 `src/pages/WeeklyPage.tsx`。

状态：`文档设计，代码落地未确认`

- 前端重组已进入第一轮结构拆分，TanStack Query 不再是待引入事项。
- 进一步的全量拆分与体验深化仍属于高风险 P1/P0 后动作，不得越过安全、数据、构建和核心链路 P0。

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
- 当前主库 schema 28，迁移已演进至 `028_note_categories.js`。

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
- `deploy_server.py` 要求 `CRM_ALLOW_PRODUCTION_DEPLOY=true` 和完整生产安全变量，配置 Basic Auth、CORS、ADMIN_TOKEN 与受限环境文件。
- `deploy_server.py` 和 `import_to_server.py` 均已使用 `better-sqlite3.backup()` 和 `integrity_check`，不再裸复制 WAL 主库。
- `import_to_server.py` 要求 `CRM_ALLOW_PRODUCTION_IMPORT=true`，关键远程命令失败时停止。
- 发布脚本契约测试和 Python 语法检查已通过；尚未执行真实生产部署。

状态：`文档设计，代码落地未确认`

- CDN。
- 对象存储。
- 负载均衡。
- 多实例部署。

## 3. 核心业务模块事实

### 3.1 战情/仪表盘

状态：`代码已确认`

- 有 `dashboard` Tab。
- 展示 KPI、年度目标、客户数、待办、营收、商机概览。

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

- 客户详情已形成第一版作战室，独立 URL 与更深的信息重排仍属后续体验优化。
- 作战笔记已使用独立 `customer_battle_notes`，不再与普通 `notes` 混用。
- AI 客户策略采用可编辑草稿和确认写入；作战笔记可生成客户跟进待办。

### 3.3 商机

状态：`代码已确认`

- `opportunities` 支持 6 阶段，来源于旧 `pipeline_stages` 迁移。
- 支持创建、更新、阶段推进、Win/Lost/Restore。
- 支持丢失原因。
- 已有 `expected_close_date`、`status_description` 字段。
- 当前商机业务主表已切到 `opportunities`，`/api/opportunities` 为主入口，`/api/pipeline` 仅作兼容桥。

当前状态补充：

- 商机删除接口为软归档，历史时间线保留。
- `server/routes/pipeline.js` 仅作为兼容桥，主业务读写走 `/api/opportunities`。
- 详情面板已使用预计关闭、状态说明、概率、下一步和阻碍。
- `GET /api/opportunities/:id`、人工活动接口和时间线读取已落地。
- `021_opportunity_battle_fields.js`、`022_todo_opportunity_link.js` 已应用；待办可保存 `opportunity_id` 并拒绝跨客户关联。
- `020_opportunities_cutover.js` 已删除旧表；生产回放仍必须先备份、核数并保留恢复路径。

### 3.4 待办/速记

状态：`代码已确认`

- 待办 CRUD。
- 待办状态筛选。
- 待办客户关联。
- 速记写入 `notes`。
- 速记可通过 `memoryLogger.note` 写入客户域 `meeting`。
- 速记允许不关联客户；`027_optional_note_customer.js` 将 `notes.customer_id` 改为可空并使用 `ON DELETE SET NULL`。
- `PUT /api/notes/:id/link-customer` 可后补关联，并同步来源记忆和 `ai_memory_links`。
- `todos.category` 三分类已落地，合法值为 `customer_followup`、`internal`、`personal_review`。
- 待办创建、首次完成和归档均写入带真实 `todos.id` 的记忆日志。
- 提醒、重复任务和复杂优先级仍不在本轮范围。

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

- 首屏已显示 AI 可用状态、已纠正数量和六项记忆健康指标。
- 未关联客户、低可信、非法类型、待审核、缺来源指标可进入审计队列。
- 手动写入记忆和四域记忆池保留。
- AI 配置、连接测试和 Provider 预设已折叠下沉。
- `/api/ai/config` 返回 `apiKeyMasked`，不返回完整 Key。
- 桌面 `1440x900` 和移动端 `390x844` 已完成可视点验。

当前判断：

- 已达到“销售 AI 控制台 + 记忆审计入口”的第一版边界。
- 尚未实现完整 AI 建议质量看板、采纳率分析或统一 AI 工作台，这些继续作为后续体验优化。

### 3.7 AI记忆/审计

状态：`代码已确认`

- 后端有 `/api/memories` 查询、创建、更新、软归档、统计、未关联审核、批量操作。
- `/api/ai/audit` 已输出四域统计、五类问题指标和纠错数量。
- `/api/memories/audit-queue` 已提供五类白名单队列，非法 kind 返回 400。
- `/api/memories/:id/correct` 已提供纠错链路。
- 前端 `MemoryAuditModal` 已支持关联客户、无需关联、纠错和归档。
- `ai_memories`、`ai_source_files`、`ai_import_jobs`、`ai_memory_links` 已存在。

当前风险：

- 历史记忆大量 `review_status` 为空，因此按当前定义进入待审核积压。
- 审计弹窗当前每次读取 50 条，尚未实现分页和批次处理进度。
- 纠错关系已保存到 `ai_memory_links`，但 UI 尚未提供完整关系图或旧版/新版详情跳转。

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

- L1 业务事实层：来自 `customers`、`contacts`、`opportunities`、`todos`、`notes`、`weekly_*`。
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

- 周报重点、每日记录、行动项变更写入覆盖不完整。
- 自动日志和需人工审核的 AI 洞察尚未形成不同的审核优先级策略。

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

- `ai_query_log` 多数路径未完整使用。
- 历史低质量记忆的批次治理和处理进度仍需一周试运行验证。

### 4.5 审核/纠错/归档能力

状态：`代码已确认`

- 未关联记忆查询。
- 关联客户。
- 标记无需关联。
- 归档并记录原因。
- 批量操作。
- 统计汇总。
- 五类审计队列。
- 归档旧版、创建修正版、记录双向 `corrects` / `corrected_by` 链接。
- 默认上下文过滤归档、错误、已纠正和低可信记忆。

当前缺口：

- 审计队列缺少分页、批次操作和处理进度。
- 纠错关系缺少完整可视化。

## 5. repowiki 与当前代码不一致

| 项目 | 当前判断 | 处理方式 |
| --- | --- | --- |
| repowiki 多处版本 V26.06.13 | `已过期/不可直接迁移` | 以 `VERSION.md` 和 `/api/health` 的 V26.07.04 为准 |
| `ARCHITECTURE.md` 标注 V26.06.17 | `已过期/需核对` | 作为架构参考，不作为版本事实 |
| 文档混用 React 18/19 | `已过期/需核对` | 以 `package.json` 为准 |
| README 引用 | `不可作为事实源` | 后续文档不使用 README |
| AI disabled/预留描述 | `部分过期` | 当前 AI Provider 已接入，但多 Agent/战略中心仍预留 |
| AI 记忆审核入口 | `代码已确认` | 已嵌入 AI中枢；未采用 repowiki 描述的独立导航页 |
| 软删除原则 | `核心链路已落地` | 客户、商机、待办、记忆等核心对象已软归档；周报派生数组替换继续审计 |
| CORS 白名单/鉴权/RBAC | `部分已落地` | CORS 和写接口保护已落地；Basic Auth 属发布侧，RBAC 不作为本轮目标 |
| CDN/对象存储/负载均衡 | `文档设计，代码落地未确认` | 不写成当前部署事实 |

## 6. P0 风险清单

- 明文生产凭据风险：必须扫描仓库、文档、规则、部署脚本。
- CORS 已收紧为 `cors(config.CORS_OPTIONS)`，但仍需在发布侧继续确认线上边界。
- `server/index.js` 已不再使用裸放 `app.use(cors())`。
- 当前已存在统一写接口保护与 `ADMIN_TOKEN` 机制，仍需关注发布侧 Basic Auth。
- 生产数据库可能被本地库覆盖。
- 客户、商机、待办等核心业务删除已转为软归档；周报派生数组替换和记忆纠错语义仍需后续统一审计。
- `/api/memories` 与 `/api/ai/memory-pool` 已统一为软归档；发布前仍需做回归点验。
- `server/routes/pipeline.js` 目前仅作为兼容桥，删除路由不再是当前主路径，但兼容层仍需继续观察。
- 待办创建、首次完成和归档日志已补齐；周报重点、每日记录和行动项变更的日志覆盖仍不完整。
- AI 记忆类型和四域归属若错配，会污染上下文。
- AI 配置若泄露完整 Key，禁止上线。
- 用户已选择 `Nginx Basic Auth + 后端写接口 ADMIN_TOKEN` 作为第一版访问保护目标，其中后端写保护已落地，Nginx Basic Auth 仍属发布侧待确认项。
- 周报反思和记忆纠错已具备可见确认/明细；客户策略等其他 AI 洞察仍需在最终主链路验收中逐项确认。

## 7. P1 优化清单

- 战情总览升级为“KPI置顶 + 今日作战队列 + 行动清单兜底”。
- 客户详情完整重做为“客户作战室 + 客户资料库”。
- `customer_battle_notes` 已落地，原 `notes` 保留为速记和历史资料。
- 商机升级为独立详情面板；独立路由页面仍是后续体验优化项。
- `opportunities` 主表已落地并承接当前商机读写，旧 `pipeline_stages` 仅保留为迁移历史和兼容参考。
- 新增并实际使用 `opportunity_activities` 类型的商机时间线。
- 新增 `todos.opportunity_id`，商机下一步可生成有来源的客户跟进待办。
- 待办三类分类已落地；提醒、重复任务和复杂优先级仍不做。
- 周报四源素材和确认后写入已落地；三阶段提问质量仍需优化。
- AI中枢销售控制台、记忆审核入口和纠错链已落地。
- 删除/归档/纠错核心语义已统一；剩余工作是历史积压治理和关系可视化。
- 前端全量重组已进入第一轮拆分并引入 TanStack Query；后续深化仍属于高风险 P1/P0 后动作。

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
  - 仅本地开发可从 `localStorage.crm-admin-token` 注入临时 token。
  - 生产浏览器构建不接收 `VITE_*` 管理 token；服务端写 token 只存在于后端运行环境。
  - 读请求不强制 token。
- 本地数据库路径统一：
  - `server/database.js` 改为读取 `server/config/index.js` 的 `DB_PATH`。
  - `DB_PATH` 可由环境变量覆盖，降低部署覆盖生产库风险。
- 核心业务表新增软归档字段：
  - 迁移：`server/db/migrations/018_p0_archive_guards.js`。
  - 表：`customers`、`contacts`、`opportunities`、`pipeline_stages`、`todos`、`notes`、`invest_items`。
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

- `npm run lint` 已通过，本分支不再保留这条失败记录。
- `weekly.js` 中仍存在物理删除：
  - 替换周重点时删除旧 `weekly_focuses`。
  - 同步下周计划时删除并重建 `weekly_focuses`。
  - 删除周行动项时物理删除 `weekly_actions`。
  - 当前判断：这些属于数组替换/派生同步语义，不是客户、商机、待办、记忆等核心历史删除；但后续周报复盘阶段应改成归档或重写为有审计的替换语义。
- 历史迁移 `013_fix_w24_weekly.js`、`014_fix_weekly_all.js` 仍包含物理删除，用于历史数据修复。后续若需要生产重放迁移，必须先备份并确认不会重复破坏当前数据。
- 本地测试曾通过 PowerShell 写入中文 JSON，初始文本显示为问号；已按 ID 修正为 `验收测试-` 前缀并保持归档。后续接口验收如需中文写入，应使用 UTF-8 明确编码请求体。
- 生产 Basic Auth 仍需部署侧配置，并在发布前由 `crm-release-guard` 验证。
- 尚未执行线上只读 smoke，也未进行任何生产操作。

## 12. Phase 4 商机独立化实施记录（2026-07-15）

状态：`代码已确认`

### 12.1 已落地内容

- `021_opportunity_battle_fields.js` 已增加 `probability`、`next_action`、`blocker`。
- `GET /api/opportunities/:id`、`GET /api/opportunities/:id/activities` 和 `POST /api/opportunities/:id/activities` 已落地。
- 人工时间线类型限制为 `note`、`next_action`、`blocker`、`review`，空内容和非法类型返回 400。
- `OpportunityDetailPanel` 已接入看板卡片，支持详情编辑、阶段推进、Win/Lost/Restore、软归档和时间线。
- `022_todo_opportunity_link.js` 已增加 `todos.opportunity_id`，待办路由拒绝跨客户商机关联。
- 下一步动作可显式创建带客户和商机来源的客户跟进待办。
- 本地验收脚本：`server/scripts/acceptance-opportunity-smoke.ps1`，强制 localhost 和 UTF-8 请求体。

### 12.2 验证记录

- 后端测试：5 tests，5 pass。
- `npm.cmd run build`：通过；主 bundle 大于 500KB 为非阻断警告。
- `npm.cmd run lint`：通过，0 error。
- migration 021 smoke：health、详情字段更新、人工时间线、阶段推进、跟进待办、归档均通过。
- migration 022 UTF-8 HTTP smoke：health `ok`、schema 22、待办返回 `opportunityId`、商机过滤返回 1 条、跨客户关联返回 400。
- smoke 测试数据已软归档；重启后只读核对活跃 `验收测试-` 客户/商机/待办均为 0。
- 迁移前一致性备份：`data/backups/crm-pre-021-20260715.db`、`data/backups/crm-pre-022-20260715.db`。

### 12.3 阶段边界

- 本阶段采用独立详情面板，尚未引入独立 URL 路由。
- 商机动作已能生成有来源待办，但待办三类分类和 `memoryLogger` 全覆盖属于 Phase 5。
- 商机时间线尚未自动进入周报四源素材池，属于 Phase 5。
- 未执行线上只读 smoke；生产 Basic Auth 仍需发布侧验证。

## 13. Phase 5 待办与周报复盘实施记录（2026-07-15）

状态：`代码已确认`

### 13.1 数据与接口事实

- 当前本地 schema version：24。
- `023_todo_categories.js` 已增加三类待办和数据库约束。
- `024_weekly_reflection_drafts.js` 已增加独立反思草稿表；同一周可保留多次草稿，不覆盖已确认历史。
- `/api/todos` 已支持分类筛选和写入校验，并补齐创建、首次完成、归档的 `memoryLogger.todo` 来源 ID。
- `weeklyReflectionService` 已把完成待办、速记、客户作战笔记、商机时间线合并为带证据的 `weeklySources`。
- `/api/ai/weekly-reflection/conclude` 已停止直接写入长期记忆。
- `/api/ai/weekly-reflection/confirm` 是周报反思长期记忆的唯一确认入口，重复确认不会重复写入。
- 确认写入使用 `system_reflection_confirmed`、`weekly_reports`、`weekId` 和 draft metadata 作为来源证据。

### 13.2 验证事实

- 后端全量测试：10 tests，10 pass，0 fail。
- `npm.cmd run build`：通过；主 bundle 大于 500KB 为非阻断警告。
- `npm.cmd run lint`：通过，0 error。
- `git diff --check`：无空白错误，只有既有换行提示。
- Phase 5 HTTP smoke 输出：`health=ok`、schema 24、三分类通过、非法分类返回 400、商机待办关联通过、周报写入后恢复。
- 清理后活跃 Phase 5 测试客户、商机、待办、记忆及周报残留均为 0。
- schema 22 回退库和 schema 24 当前快照均通过 `PRAGMA integrity_check`。
- 未执行线上只读 smoke、生产写测或生产数据库迁移。

### 13.3 Self-improvement 记录

- PowerShell HTTP 请求必须使用 UTF-8 `StringContent`，否则中文外键/名称 smoke 可能产生误报。
- SQLite WAL 数据库不能用裸 `Copy-Item` 作为一致性备份；必须使用 SQLite backup API 并执行 `integrity_check`、schema version 和关键表核对。
- 子代理长时间无返回时应保留 RED 测试和明确写集，关闭后先检查是否已有改动同步，避免覆盖代理成果。
- 新增 GET 参数校验时必须检查 catch 是否保留业务状态码，不能把预期 400 吞成 500。

### 13.4 下一阶段入口

- Phase 6 已完成本地实现和验收。
- 下一入口为最终全 Goal 验收、文档一致性审计和分支收口。
- 仍不得绕过生产操作授权和 P0 上线闸门。

## 14. Phase 6 AI 中枢与记忆审计实施记录（2026-07-15）

状态：`代码已确认`

### 14.1 数据与接口事实

- 当前本地 schema version 仍为 24；Phase 6 未新增数据库迁移。
- `memoryAudit.audit()` 已增加 `unlinkedCustomerMemories`、`lowConfidence`、`invalidTypes`、`pendingReview`、`missingSourceEvidence` 和 `corrected`。
- 审计队列 kind 白名单为 `unlinked_customer`、`low_confidence`、`invalid_type`、`pending_review`、`missing_source`。
- 纠错会将旧记忆软归档并标记 `review_status=corrected`；新记忆来源为 `correction`，并建立双向纠错链接。
- `contextBuilder` 默认排除归档、低可信、`archived`、`corrected` 和 `wrong` 记忆。
- AI中枢已完成首屏重组和 `MemoryAuditModal` 接入。
- 移动 App Shell 已修复横向 Flex 挤压：移动断点改为纵向布局，主体宽度 100%。

### 14.2 验证事实

- 后端全量测试：13 tests，13 pass，0 fail。
- `npm.cmd run build`：通过；主 bundle 约 978KB，为非阻断拆包警告。
- `npm.cmd run lint`：通过，0 error。
- `git diff --check`：无空白错误，只有换行提示。
- Phase 6 smoke：health `ok`、版本 `V26.07.01`、低可信和纠错指标可见、低可信默认上下文不可见、修正后高可信可见、非法 kind 返回 400。
- 可视验收：桌面和移动端首屏、审核队列、纠错表单无明显重叠或横向溢出。
- 清理后活跃 Phase 6 测试客户和记忆均为 0，主库 `integrity_check=ok`，测试服务无残留。
- 发布脚本 P0 契约测试 2/2 通过，`py -3 -m py_compile deploy_server.py import_to_server.py` 通过；缺少显式授权时两脚本均在连接服务器前退出。
- 未执行线上只读 smoke、生产写测或生产数据库迁移。

### 14.3 Self-improvement 记录

- Browser 可视验收必须同时读取计算后的布局边界；全页截图对 fixed 元素的拼接可能产生假象，不能只凭单张 full-page 图判断。
- 移动端 App Shell 的页头、主体和底部导航必须有明确的纵向流约束，不能只把侧栏宽度设为 0。
- 记忆审计指标需要区分“安全异常”和“历史治理积压”；大量待审核不应自动等同于系统故障，但必须进入试运行治理。
- 完成声明必须使用同一轮的新鲜测试、build、lint、smoke、清理和完整性证据。
- 所有 HTTP smoke 必须在脚本和契约测试中强制独立端口、临时 `DB_PATH` 和退出清理；不能只依赖操作者记得切换数据库。
- 浏览器写测只允许使用“验收测试/沙盒”实体；如果误触真实实体，必须先做 SQLite 一致性备份，再按精确 ID、来源和时间戳清理，最后重跑总量、活动量和 `integrity_check`。
- 发布流程要把“本地候选版本号与文档同步”和“生产部署授权”拆成两个门；本地完成不等于生产已发布。
- `/api/memories` canonical 与 legacy AI 入口的统一不能只写在文档中，必须由查询、单条归档和批量归档契约测试持续约束。

## 15. 最终本地状态审计（2026-07-15）

状态：`代码已确认`

- 当前分支：`codex/crm-major-refactor`；本地候选版本已统一为 `V26.07.04`，生产尚未部署。
- 主库 schema 28，迁移 025/026/027/028 已应用；`opportunities` 已承接全部商机读写，`pipeline_stages` 表已删除，仅迁移脚本和测试保留历史参考，兼容的是 `/api/pipeline` 路由。
- `/api/memories` 是 canonical API；`/api/ai/memory-pool`、`/api/ai/memory/:id` 和批量入口仅为兼容路由，统一委托 `memoryService`。
- 记忆纠错语义已统一为“归档旧版 + 创建修正版 + 双向链接”；剩余风险是周报派生数组替换和历史积压治理。
- 前端 6 个测试文件、16 tests 全部通过；后端 45 tests 全部通过；build、lint、Python 语法检查和 diff check 通过。
- QuickNote 无障碍回归已覆盖对话框语义、Esc 关闭和焦点回收；浏览器默认视口已恢复为 `1440x900`。
- 主 bundle 约 983KB 和仪表盘图表初始尺寸警告属于非阻断性能/布局观察项。
- 本地一致性备份 `data/backups/crm-pre-schema26-20260715-080712.db` 为 schema 24，备份与主库均 `integrity_check=ok`。
- 迁移 027 前一致性备份 `data/backups/crm-pre-v26.07.03-schema27-20260715-174257.db` 为 schema 26；迁移前后客户36、待办25、商机26、周重点42、记忆206、速记0，主库与备份均 `integrity_check=ok`。
- 迁移 027 自动测试使用含活跃/归档速记的 schema 26 数据库，验证全部字段和 ID 保全、自增序列连续、`idx_notes_is_archived` 与复合索引恢复、`ON DELETE SET NULL` 和 `integrity_check=ok`。
- 主库当前总记录核对：customers 36、opportunities 26、weekly focuses 42、memories 206；其中既有测试标记记录来自迁移前备份，本轮最终验证未新增，不擅自删除。
- 最终数据保护复核发现先前验收曾对真实商机 20 执行一次“丢单 -> 恢复”，留下 2 条时间线和 2 条自动记忆；已先创建 `data/backups/crm-pre-test-artifact-cleanup-20260715-171438.db`，再精确清理这 4 条测试副作用并恢复商机原更新时间。清理后主库 `integrity_check=ok`、memories 总量 206、活动记忆 173。
- 隔离 smoke 与目标闭环 smoke 均返回 `V26.07.04 / schema 28`；浏览器点验覆盖默认桌面视口和 `390x844` 移动视口，客户、商机、周报、AI 中枢、记忆审计、速记主链路可打开。
- 未执行生产部署、线上写测、线上只读 smoke 或生产数据库迁移。
- 最终代码复审的 9 类阻断问题和 1 个复审缓存旁路均已修复；收尾审计另补齐未关联速记、后补客户关联、可编辑 AI 草稿和作战笔记生成待办，并保持 `/api/memories` canonical 边界不变。
## 13. V26.07.04 当前状态审计补丁

### 代码已确认

- 根项目版本号：`package.json` 为 `26.7.4`。
- 后端版本号：`server/package.json` 为 `26.7.4`。
- 默认应用版本：`server/config/index.js` 的 `APP_VERSION` 默认值为 `V26.07.04`。
- 安全边界测试：`server/tests/security-boundaries.test.js` 覆盖读接口、写接口 token、CORS 生产配置和前端 token 暴露边界。
- 目标闭环 smoke：`server/scripts/acceptance-goal-closure-smoke.js` 使用临时数据库、loopback CRM server、loopback AI fixture server，全部写请求走 `x-admin-token`，全部业务测试数据使用 `验收测试-` 前缀。
- 备份脚本：`server/scripts/backup-database.js` 使用 SQLite backup API，生成数据库备份和 manifest，并记录 integrity/count 证据。
- AI 记忆语义：`/api/memories` 是 canonical；legacy `/api/ai/memory-pool` 与 `/api/ai/memory/:id` 必须委托统一服务，删除/归档语义不得分叉。

### 本地主库审计

- 本地主库路径：`data/crm.db`。
- 当前 schema：28。
- `PRAGMA integrity_check`：`ok`。
- 清理前备份：`data/backups/crm-pre-v26.07.04-sandbox-cleanup-20260716-030023.db`，manifest 为同名 `.manifest.json`。
- 清理后核心计数：customers 30，contacts 12，notes 0，todos 22，opportunities 24，weekly_reports 12，weekly_focuses 42，weekly_reflection_drafts 0，ai_memories 194，customer_battle_notes 0。
- 清理后 `验收测试-` 沙盒残留：customers、contacts、notes、todos、opportunities、weekly_reports、weekly_focuses、ai_memories、customer_battle_notes 均为 0。

### 文档设计，代码落地未确认

- 生产 Nginx Basic Auth 尚未由本轮执行。
- 生产数据库备份、生产迁移、线上 `/api/health`、线上只读 smoke 尚未执行。
- 生产发布、tag、push、PR、merge 均不在本地候选版自动范围内。

### 已过期/不可迁移

- `.cursor` 不读取、不分析、不迁移。
- README 不作为事实源。
- `.qoder` 中的旧版本号、禁止真实 AI、禁止重构现有业务、未脱敏生产细节不作为当前规则。

完整候选版证据见 `docs/harness/07_v26.07.04-release-evidence.md`。
