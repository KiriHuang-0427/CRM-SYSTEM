# V26.07.04 发布复盘与 Skill 沉淀

## 目的

记录本次大版本上线中可复用的工程经验，作为后续 `crm-release-guard`、`crm-acceptance-checker`、`crm-spec-planner` 的补充事实源。

## 可复用经验

- 发布前必须先确认本地部署环境变量只存在于本机私密文件中，且只输出变量名，不输出值。
- 生产部署必须显式开启 `CRM_ALLOW_PRODUCTION_DEPLOY=true`，并验证 `known_hosts` 文件存在。
- Basic Auth 登录时，浏览器输入的是用户名和明文网页登录密码；不是 `{SHA}` hash、`ADMIN_TOKEN` 或 SSH 密码。
- nginx `500` 要先看 nginx error log，不要直接假设前端或 Node 服务坏了。
- Basic Auth 密码文件必须让 nginx worker 可读；部署脚本应确保文件权限为 `root:www-data 640`。
- 线上 smoke 要分层：服务器内部 loopback 验证 Node 和数据库，公网验证 nginx、HTTPS 和 Basic Auth 边界。
- 本地 commit、远端 push、生产部署、线上 smoke 是四个不同状态，报告时必须分开。

## 本次事故样本

- `deploy_server.py` 内部重复 `import time` 导致 Python 将 `time` 识别为局部变量，备份路径生成前触发 `UnboundLocalError`。
- Basic Auth 文件权限不满足 nginx worker 读取要求，导致登录后返回 `500 Internal Server Error`。
- GitHub push 多次因网络连接失败而未同步，但生产部署已成功；后续报告必须明确区分这两个状态。

## 后续规则

- 分支命名默认使用 `codex/VYY.MM.PATCH-中文目的`。
- 示例：`codex/V26.07.05-发布修复-BasicAuth权限`。
- 发布脚本变更必须配套测试，尤其是认证、备份、回退、生产门禁和 smoke 边界。
- 不在文档或 skills 中记录完整服务器地址、密码、token、hash 或生产命令转录。
