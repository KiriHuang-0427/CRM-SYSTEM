# CRM Codex Skills 迁移记录

> 文档用途：记录 `.qoder` 到全局 Codex skills 的迁移结果、清洗边界和后续扩展范围。
> 全局位置：`C:\Users\tt\.codex\skills`。
> 原则：只迁移仍有效的流程、工程规则、验收规则和记忆审计规则，不整包搬迁 `.qoder`。

## 1. 已创建 Skills

| Skill | 职责 | 触发场景 |
| --- | --- | --- |
| `crm-spec-planner` | Harness 目标边界、规格书、验收标准、现状审计、执行队列和前端人工操作 SOP | 需求澄清、文档刷新、大版本规划、SOP 规格生成 |
| `crm-sales-operator` | 客户作战、商机推进、待办/速记、周报复盘的销售分析 | 销售工作流、客户策略、商机推进和周报复盘 |
| `crm-acceptance-checker` | P0/P1/P2、上线前硬验收、SOP 人工执行、一周试运行验收 | 判断能否上线、主链路点验、实际结果记录和改进汇总 |
| `crm-release-guard` | 版本、备份、发布、线上 smoke、回退检查 | 发版、部署、版本同步、生产检查和回退计划 |
| `crm-memory-auditor` | AI 记忆四域四层、来源证据、归档、纠错和未关联审核 | AI 记忆写入、审计、纠错和污染排查 |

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

未作为事实源：

- `.cursor`
- README
- 未经当前代码确认的 repowiki “已落地”描述

## 3. 已迁移规则

- 先检查当前代码和事实源，不凭历史文档或记忆推断。
- SQL 写入前确认表结构并使用参数化查询。
- API 分页和过滤的 `rows`、`total` 条件必须一致。
- 保护复杂交互中的用户输入。
- P0 任一失败禁止上线。
- 发布前必须完成构建、备份、smoke 和回退检查。
- AI 记忆写入必须符合四域四层、合法类型和来源证据。
- AI 洞察、客户策略和周报反思写入长期记忆前必须可见确认或展示写入明细。

## 4. 已清洗或不迁移内容

- 旧版本号和过期版本规则。
- “禁止接入真实 AI”等过期禁令。
- “禁止重构现有业务”等与本轮大版本目标冲突的规则。
- README 优先读取或更新规则。
- `.cursor` 内容。
- 明文凭据、完整 API Key、服务器敏感信息和完整生产操作命令。
- 未经校验的产品、竞品、行业、话术和案例知识；这些内容留到 references 第二轮迁移。

## 5. 基础校验结果

- 5 个 skill 均包含 `SKILL.md` 和 `agents/openai.yaml`。
- `SKILL.md` frontmatter 只保留 `name` 和 `description`。
- skill 名称均为小写 hyphen-case，目录名与 `name` 一致。
- 静态敏感信息检查未写入完整生产凭据。
- 2026-07-15 复核时，设置 `PYTHONUTF8=1` 后 5 个 CRM skills 均通过 `quick_validate.py`。

## 6. 后续 References

第二轮可单独处理：

- 产品知识 references
- 竞品情报 references
- 行业知识 references
- 销售话术 references
- 周报、客户和商机案例模板

这些内容进入 skill 前必须验证时效性和事实来源。

## 7. V26.07.04 发布经验回写

- `crm-acceptance-checker`：候选版本收口必须检查构建、主链路、记忆归档一致性和线上访问边界。
- `crm-release-guard`：版本升级必须同步各版本事实源；发布前必须有 SQLite 备份清单，生产动作必须单独授权。
- `crm-memory-auditor`：`/api/memories` 是 canonical 接口；旧 AI memory 路由只能委托统一服务，归档记录必须可查询审计。
- `crm-spec-planner`：发布计划必须分别记录本地 commit、远端 push、生产部署和线上 smoke。
- `crm-sales-operator`：第一轮只保留销售作战流程，旧知识库内容不得未经校验写成当前事实。

详细发布复盘见 `docs/harness/08_release-lessons.md`。

## 8. 2026-07-16 前端人工操作 SOP 能力

本轮没有新增第六个 skill，采用“规格生成 + 验收执行”双职责闭环：

- `crm-spec-planner` 负责扫描当前路由、页面、弹窗、控件、状态和跨模块流程，默认生成 `docs/harness/09_frontend-operation-sop.md`。
- `crm-acceptance-checker` 负责按 SOP 逐条执行，记录实际结果、证据、问题编号和改进建议。
- SOP 模板位于 `crm-spec-planner/references/frontend-operation-sop.md`。
- 每个可交互控件必须映射到至少一个稳定 SOP ID，未映射控件数必须为 `0` 才能标记规格完成。
- 每个操作步骤都必须同时写明可观察的界面预期结果和持久化/跨页面结果。
- 执行结果只允许 `未执行`、`通过`、`失败`、`阻塞`，不得用代码检查代替人工执行结果。
- 写测试只使用 `SOP-<MODULE>-<timestamp>` 沙盒数据；未获明确授权时不得在线上进行写入或破坏性测试。
- 问题按频率、严重度、数据影响、销售工作影响和预计改造成本汇总，用于形成下一轮 Harness 规格输入。

本次仅更新全局 skills 和本迁移记录，不修改 CRM 业务代码、数据库或生产环境。
