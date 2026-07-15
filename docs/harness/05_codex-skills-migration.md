# CRM Codex Skills 迁移记录

> 文档用途：记录 `.qoder` 到全局 Codex skills 的第一版迁移结果、清洗边界和后续扩展范围。  
> 目标位置：`C:\Users\tt\.codex\skills`。  
> 迁移原则：只迁移仍有效的流程、工程规则、验收规则、记忆审计规则；不整包搬迁 `.qoder`。

## 1. 已创建 skills

| Skill | 职责 | 触发场景 |
| --- | --- | --- |
| `crm-spec-planner` | Harness 目标边界、规格书、验收标准、当前状态审计、执行队列 | 需求澄清、文档刷新、大版本规划、Qoder/Codex 迁移规划 |
| `crm-sales-operator` | 客户作战、商机推进、待办/速记、周报复盘的销售作战分析 | 讨论销售工作流、客户策略、商机推进、周报复盘 |
| `crm-acceptance-checker` | P0/P1/P2、上线前硬验收、一周试运行验收、主链路点验 | 判断能否上线、补验收标准、设计 smoke 和试运行指标 |
| `crm-release-guard` | 版本、备份、发布、线上 smoke、回退检查 | 发版、部署、版本同步、生产检查、回退计划 |
| `crm-memory-auditor` | AI 记忆四域四层、类型归属、来源证据、归档/纠错/未关联审核 | AI 记忆写入、审计、纠错、上下文污染排查 |

## 2. 素材来源

已读取并清洗：

- `.qoder/rules/crm-development.md`
- `.qoder/rules/structured-workflow.md`
- `.qoder/rules/role.md`
- `.qoder/agents/structured-planner.md`
- `.qoder/skills/crm-release/SKILL.md`
- `docs/harness/01_project-goal-boundary.md`
- `docs/harness/02_project-specification.md`
- `docs/harness/03_acceptance-criteria.md`
- `docs/harness/04_current-state-audit.md`

未使用：

- `.cursor`
- README
- 未经当前代码确认的 repowiki “已落地”描述

## 3. 已迁移内容

- 先查代码和事实源，不凭历史文档或记忆假设。
- SQL 写入前确认表结构，使用参数化查询。
- API 分页/过滤统计必须保证 `rows` 与 `total` 条件一致。
- 复杂交互应保护用户输入，例如周报反思和多步骤 AI 流程。
- P0 任一失败禁止上线。
- 发布前需要构建、备份、smoke、回退边界。
- AI 记忆写入必须符合四域四层、合法类型和来源证据。
- AI 洞察、客户策略、周报反思写入长期记忆前必须可见确认或展示写入明细。

## 4. 已清洗或不迁移内容

- 旧版本号和过期版本规则。
- “禁止接入真实 AI”等已过期禁令。
- “禁止重构现有业务”等与本轮大版本目标冲突的旧规则。
- README 优先读取和更新规则。
- `.cursor` 内容。
- 明文凭据、完整 API Key、服务器敏感凭据。
- 未脱敏的生产服务器 IP、私密路径、完整生产操作命令。
- 产品/竞品/行业/话术/案例详细知识；这些进入后续第二轮 references 迁移。

## 5. 校验结果

- 5 个 skill 均已包含 `SKILL.md`。
- 5 个 skill 均已包含 `agents/openai.yaml`。
- `SKILL.md` frontmatter 只保留 `name` 和 `description`。
- skill 名称均为小写 hyphen-case，目录名与 `name` 一致。
- 静态敏感信息检查未发现真实服务器 IP、旧版本号或完整凭据。

限制：

- 2026-07-15 复核：Python 3.10.11 可用；设置 `PYTHONUTF8=1` 后，5 个 CRM skills 均通过 `quick_validate.py`。

## 6. 后续建议

第一版 skills 已支撑本轮 P0 改造，后续用于最终验收、发布守卫和持续审计。

第二轮 skills 建议单独处理：

- 产品知识 references。
- 竞品情报 references。
- 行业知识 references。
- 销售话术 references。
- 周报/客户/商机案例模板。
## 7. V26.07.04 后建议回写到 CRM skills 的规则

本轮候选版不重新创建 skills，但后续维护 5 个 CRM skills 时应补充以下规则：

- `crm-acceptance-checker`：增加 `smoke:goal-closure` 为候选版收口标准；增加主库 `验收测试-` 残留为 P0 失败；增加 legacy memory archive parity 为 P0。
- `crm-release-guard`：版本升级必须同步 `package.json`、`server/package.json`、`server/config/index.js` 和 `/api/health`；发版前必须有 SQLite backup manifest；生产动作必须单独授权。
- `crm-memory-auditor`：明确 `/api/memories` 为 canonical；`/api/ai/memory-pool`、`/api/ai/memory/:id` 只能委托统一服务；归档后必须能通过 `includeArchived=true` 查回审计字段。
- `crm-spec-planner`：文档包收口时必须新增 release evidence 文档，记录技能规则、Harness 验收补丁、第二轮优化输入和 references 迁移判断。
- `crm-sales-operator`：第二轮再迁移产品/竞品/行业/话术 references；第一轮只保留销售作战流程，不把旧知识库内容无校验地写成当前事实。

仍不迁移：`.cursor`、README、明文凭据、完整生产命令、过期版本号、过期禁令。
