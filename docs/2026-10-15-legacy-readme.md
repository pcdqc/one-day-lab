# 一日实验室

微信小程序待上线版本：首个样本“先获取信息再决策”现改为群聊事件——追一条线索、发一条说明、看到九种组合后果，并可匿名邀请朋友选择同一事件，再把判断迁移到新场景与一周实践。旧版三条人物启发的四次选择情境仍可从首页进入。课程 v2 已获项目负责人对精确内容摘要的独立签收；项目负责人现已授权在代码评审通过后合入并替换已发布的 MirinDaO；实际替换仍取决于真机验收、微信平台审核与发布结果。历史 v1 课程签收仍单独保留。新体验说明及审核包见 [体验 v2](docs/2026-10-15-experience-v2.md)。

## 本地开发

需要 Node.js 22.22+、npm，以及用于预览/提审的微信开发者工具。

```sh
npm ci
npm run check
```

构建结果在 `miniprogram/dist/`。用微信开发者工具打开仓库根目录，`project.config.json` 指向该目录。仓库中的 `touristappid` 仅供本地预览；真机调试和提审需要在本机把它替换成项目自己的小程序 AppID，不提交该改动，并在微信公众平台完成相应配置。项目维护者本机已配置账号负责人提供的 AppID；账号归属和发布权限尚未在平台核实。账号、[旧情境独立内容签收](docs/release-review.md)、[历史 v1 课程签收](docs/2026-10-15-lesson-review.md)和后续验收的分工见 [交接清单](docs/wechat-appid-and-signoff.md)；提审前运行 `npm run release:check`。本机 v2 的 `npm run release:check` 已通过；真机完整游玩、实际分享发送和平台审核尚未完成。

## 目录

- `miniprogram/src/`：原生小程序页面及本机存储、分享、统计适配器
- `packages/engine/`：与平台无关的分支和复盘逻辑
- `content/scenarios/`：版本化、经审核的情境内容
- `content/lessons/`：新版“理解→迁移→一周尝试”的版本化课程
- `scripts/content.mjs`：内容导入、验证、审核登记和生成发布目录
- `server/`：可选匿名事件接收与统计服务
- `docs/`：设计、内容规范和运营说明

## 内容更新

新增情境先按 [内容规范](docs/content.md)编写 JSON，然后导入为草稿、审核并构建：

```sh
npm run content:import -- /absolute/path/new-scenario.json
npm run content:approve -- new-scenario --reviewer "姓名" --sources-checked --rights-checked
npm run check
```

审核参数表示审核者已完成资料和权利检查，不是自动授予使用人物肖像或姓名的许可。内容变更还应经代码评审；构建器仅打包 approved 情境。

## 匿名统计

默认关闭，核心体验全程可离线运行。用户可在“我的”主动开启或关闭。可选服务接收事件名称、情境 ID、内容版本和阶段，不写入用户标识、IP、设备信息或自由文本。详见 [运营说明](docs/operations.md)。

产品方案见 [docs/design.md](docs/design.md)；迭代和测试流程见 [docs/iteration.md](docs/iteration.md)。
