# CRM Goal 重启恢复状态

更新时间：2026-07-15（Asia/Shanghai）

## 当前入口

- 仓库：`C:\Users\tt\Desktop\react-vite`
- 分支：`codex/crm-major-refactor`
- 当前目录是普通 Git checkout，不是额外 linked worktree。
- Goal 保持 active；仓库内目标与当前状态以 `docs/harness/01-06` 为准。
- 当前阶段：本地候选版本 `V26.07.04` 已完成最终全量复验，等待分支收口；生产发布仍需用户明确授权。
- 未执行线上部署、线上写测或生产数据库修改。

## Superpowers 与 CRM skills

- Superpowers 插件已安装并可用，作为执行纪律层使用。
- CRM skills 作为业务知识层使用：`crm-spec-planner`、`crm-sales-operator`、`crm-acceptance-checker`、`crm-release-guard`、`crm-memory-auditor`。
- 每个阶段按以下顺序执行：读取 Harness 与阶段计划 -> 小任务实现 -> 针对性测试 -> 代码审查 -> 阶段级 build/lint/smoke -> 更新恢复记录。
- 有明确计划且任务可拆分时优先使用 `superpowers:subagent-driven-development`；强耦合任务使用 `superpowers:executing-plans`。
- 行为变化先经过 `superpowers:brainstorming` 和规格确认；实现遵循 TDD；完成声明前必须使用 `superpowers:verification-before-completion` 提供新鲜验证证据。
- 未经用户明确授权，不执行线上部署、真实生产写入、不可恢复数据库操作；Superpowers 和 self-improving-agent 均不能绕过 Harness P0 闸门。

## 已完成并验证

### 既有基线

- CORS 白名单、后端写接口 `ADMIN_TOKEN`、AI Key 脱敏、核心软归档和 AI 记忆删除语义已有实现。
- TanStack Query 已接入，前端主体已完成第一轮模块拆分。
- `customer_battle_notes` 已落地。
- `opportunities` 已成为商机主表，`pipeline_stages` 已删除，`/api/opportunities` 为主入口，旧 `/api/pipeline` 仅作兼容桥。
- `/api/memories` 是 canonical API；`/api/ai/memory-pool`、`/api/ai/memory/:id` 和批量入口统一委托 `memoryService`。
- `027_optional_note_customer.js` 已使速记可在无客户时保存，并可通过 `/api/notes/:id/link-customer` 后补关联；补关联同步来源记忆和关联证据。
- 客户作战笔记 AI 草稿可编辑后确认，且可生成 `customer_followup` 客户待办。

### 商机独立化

- 新增 `server/db/migrations/021_opportunity_battle_fields.js`：概率、下一步、阻碍字段。
- `server/services/opportunitiesService.js` 支持新字段和更新活动 before/after 审计。
- `server/routes/opportunities.js` 支持详情读取和人工时间线写入。
- `src/features/pipeline/OpportunityDetailPanel.tsx` 已提供概要、作战字段、时间线、Win/Lost/Restore、归档和生成客户跟进待办。
- `src/features/pipeline/PipelinePage.tsx` 的活跃/丢失/赢得商机卡片点击打开独立详情，不再默认跳客户详情。
- 新增 `server/db/migrations/022_todo_opportunity_link.js`：待办的 `opportunity_id` 关联。
- `server/routes/todos.js` 已校验商机存在且商机客户与待办客户一致。
- `src/lib/api.ts` 已接入 `opportunityId` 类型和读写参数。

### Phase 5 待办与周报复盘

- `023_todo_categories.js` 已落地三类待办、默认值、CHECK 约束和分类索引。
- Dashboard 已支持选择和显示客户跟进、内部事务、个人复盘。
- 待办创建、首次完成、归档均写入带真实 `todos.id` 的自动记忆日志。
- 周报反思上下文已汇总完成待办、速记、客户作战笔记和商机时间线四源素材。
- `024_weekly_reflection_drafts.js` 已落地独立草稿审计。
- `/conclude` 只生成 pending 预览；`/confirm` 才写长期记忆并支持幂等。
- 未知客户不会由 confirm 自动创建或写入未关联销售记忆。

### Phase 6 AI 中枢与记忆审计

- `memoryAudit.audit()` 已增加未关联客户、低可信、非法类型、待审核、缺来源和已纠正指标。
- `/api/memories/audit-queue` 已提供五类白名单队列，非法 kind 返回 400。
- `/api/memories/:id/correct` 已实现归档旧版、创建修正版和双向纠错链接。
- `contextBuilder` 默认排除归档、低可信、错误和已纠正记忆。
- AI中枢首屏已重组为 AI 状态、记忆健康、手动入口、四域记忆池和折叠配置。
- `MemoryAuditModal` 已支持关联客户、无需关联、纠错和归档。
- 移动端 App Shell 已修复横向挤压，移动断点使用纵向布局且主体宽度为 100%。
- 发布脚本已补齐显式生产授权、Basic Auth、CORS、ADMIN_TOKEN、安全环境文件和 SQLite 一致性备份；未执行生产操作。

## 验证证据

- `node --test server/tests/*.test.js`：45 tests、45 pass、0 fail。
- `npm.cmd run test:frontend`：6 个文件、16 tests、16 pass、0 fail。
- `npm.cmd run build`：通过；只有主 bundle 大于 500KB 的非阻断警告。
- `npm.cmd run lint`：通过，0 error。
- `git diff --check`：无空白错误，只有既有换行提示。
- 主库：schema 28，`integrity_check=ok`；`pipeline_stages` 已删除，迁移 025/026/027/028 已应用。
- Phase 6 可视点验：桌面 `1440x900`、移动端 `390x844` 的 AI中枢、审计队列、纠错表单均可操作，无横向溢出或控件重叠。
- 隔离 smoke 与目标闭环 smoke 均返回 health `ok`、版本 `V26.07.04`、schema 28；商机关联、待办分类/周范围、速记分类、记忆低可信过滤/纠错和 canonical/legacy 归档一致性均通过。
- 浏览器点验覆盖默认桌面视口和 `390x844` 移动视口；客户、商机、独立商机详情、周报、AI 中枢、记忆审计和速记可打开，无移动端横向溢出。
- V26.07.03 收尾只读点验确认速记默认选项为“暂不关联客户”，已有作战笔记显示“生成客户跟进待办”；主库无非空 AI 草稿样本，因此可编辑草稿由前端回归测试覆盖，未为点验写入真实记录。
- 提交前审查补齐迁移 027 的填充数据保全测试、归档索引恢复、显式 nullable Note 类型和 `ai_memory_links` 断言；聚焦 RED/Green 与全量回归均已执行。
- 最终数据核对：customers 36、todos 25、opportunities 26、weekly focuses 42、memories 206，`integrity_check=ok`；已精确清理一次误用真实商机产生的 4 条验收副作用，并保留清理前一致性备份。
- 发布脚本契约测试：2 tests、2 pass；Python 语法检查通过；无授权时部署和导入脚本均失败关闭。
- migration 021 本地 smoke 已通过：health ok、详情概率 35 -> 55、人工 review 时间线、阶段 3、客户跟进待办、商机归档均成功。
- 已创建本地一致性备份：
  - `data/backups/crm-pre-021-20260715.db`
  - `data/backups/crm-pre-022-20260715.db`
  - `data/backups/crm-pre-023-024-20260715.db`：schema 22 回退库，`integrity_check=ok`。
  - `data/backups/crm-post-phase5-schema24-20260715.db`：schema 24 快照，`integrity_check=ok`。
  - `data/backups/crm-pre-schema26-20260715-080712.db`：迁移前一致性备份，schema 24，`integrity_check=ok`。
  - `data/backups/crm-pre-test-artifact-cleanup-20260715-171438.db`：最终测试污染清理前快照，schema 26，`integrity_check=ok`。
  - `data/backups/crm-pre-v26.07.03-schema27-20260715-174257.db`：迁移 027 前一致性备份，schema 26，关键总量一致且 `integrity_check=ok`。
- `data/` 由 Git 忽略，不应 stage 或提交。

## migration 022 smoke 已解决

首次 HTTP smoke 曾因 PowerShell 默认请求编码导致商机外键校验失败。已新增并修正本地专用脚本：

- `server/scripts/acceptance-opportunity-smoke.ps1`
- 强制请求地址为 `http://127.0.0.1:3001`。
- 使用 `.NET HttpClient + UTF-8 StringContent`。
- 正确关联创建待办成功。
- `GET /api/todos?opportunityId=<id>` 返回 1 条。
- 另一客户关联同一商机返回 400。
- 测试数据自动软归档。

最终商机关联 smoke 输出：

```json
{"health":"ok","version":"V26.07.04","schemaVersion":28,"todoOpportunityId":21,"filteredCount":1,"mismatchedAssociationStatus":400}
```

最终待办/周报 smoke 输出：

```json
{"health":"ok","version":"V26.07.04","schemaVersion":28,"categoryCount":3,"opportunityTodoId":21,"invalidFilterStatus":400,"invalidCreateStatus":400,"weeklyWeekId":"2026-W24","weeklyDayKey":"mon"}
```

最终 AI 记忆 smoke 输出：

```json
{"health":"ok","version":"V26.07.04","schemaVersion":28,"lowConfidenceDetected":1,"correctedDetected":1,"lowQueueId":85,"filteredBefore":true,"visibleAfter":true,"invalidQueueStatus":400}
```

历史 Phase 6 只读核对：当阶段 schema version 24，活跃 Phase 5/6 测试数据均为 0，`integrity_check=ok`，3001 端口无测试服务残留。当前最终状态已演进至 schema 28。

## 下一步

1. 按 `superpowers:finishing-a-development-branch` 选择提交、PR 或保留分支。
2. 生产 Basic Auth、生产一致性备份、部署、线上只读 smoke 和生产版本核对仅在用户明确授权后执行。
3. 生产发布成功后进入一周试运行，按 `03_acceptance-criteria.md` 记录痛点、AI 建议采纳/拒绝原因和记忆纠错样本。

## Git 边界

- 保留用户已有的 `.cursor` 删除和旧 HTML 删除，不 stage、不提交、不恢复。
- 当前最终实现和文档尚未形成统一发布提交点，下一步进入分支收口。
- 不执行 `git reset --hard`、`git checkout --` 或其他破坏性回退。
- CRM 大重构本地验收已完成；Goal 在分支收口和生产发布决策完成前保持 active。
## V26.07.04 候选版恢复状态补丁

更新时间：2026-07-16（Asia/Shanghai）

当前状态：

- 分支：`codex/crm-major-refactor`。
- 候选版本：`V26.07.04` / npm `26.7.4`。
- 生产状态：未发布，未执行生产备份、生产迁移、线上 health、线上 smoke。
- 当前主库：`data/crm.db`，schema 28，`integrity_check=ok`。
- 主库 `验收测试-` 残留：已清理为 0。
- 清理前备份：`data/backups/crm-pre-v26.07.04-sandbox-cleanup-20260716-030023.db` 与对应 manifest。
- 当前核心计数：customers 30，contacts 12，notes 0，todos 22，opportunities 24，weekly_reports 12，weekly_focuses 42，weekly_reflection_drafts 0，ai_memories 194，customer_battle_notes 0。

继续执行时的硬边界：

- 不要 stage `.cursor/**` 删除、旧 HTML 删除、`data/**` 备份或数据库文件。
- 不要把本地候选版描述为已上线。
- 不要生产 deploy、push、tag、merge、PR 或生产 DB 写入，除非用户再次明确授权。
- 记忆相关接口以 `/api/memories` 为 canonical；legacy `/api/ai/memory-pool` 和 `/api/ai/memory/:id` 不得产生独立删除语义。
- 最终提交前必须重新运行 `npm run test`、`npm run build`、`npm run lint`、`git diff --check`、`npm --prefix server run smoke:goal-closure`。

候选版证据见 `docs/harness/07_v26.07.04-release-evidence.md`。
