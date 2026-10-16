# 实施与验收清单

基线 origin/main 0030f1b；工作目录 /Users/johnsig/github/one-day-lab-family，分支 codex/family-play。原目录账号配置不动。本仓库嵌在另一仓库内，宿主工作树工具不能指定嵌套仓库，因此按 Git 建立独立工作树。

- [x] 读取旧实现、用户反馈、项目规则；核对原始研究/官方资料与书目候选。
- [x] 更新目标、分龄框架、玩法、内容与低运维架构。
- [x] 新会话独立评审固定方案提交，处理发现。
- [x] 原创知识与题库 28 条、8 个卡牌情境；来源映射/边界/草稿状态/哈希工具。
- [x] family 引擎、题目生成、状态机、本地存储、计时与邀请校验。
- [x] 角色入口、家长分龄工具箱/问答/卡牌、儿童三类游戏、同机合作、成人设置。
- [x] 本机 CMS 筛选/编辑/校验/导入导出/审核包；不自动签收。
- [x] 构建和发布门槛、包体预算、文档更新、自动与视觉验证。
- [x] 新会话独立代码评审，修复并复评。
- [x] 推送候选 PR，核对 CI，提供体验目录、操作步骤和待人工验证清单。

新增路径：content/family/{catalog,sources}.json、packages/family/src、miniprogram/src/pages/family-*、miniprogram/src/lib/family*、tools/family-cms、scripts/family-content.mjs、tests/family*。

命令：npm run check；npm run family:cms；npm run family:packet；npm run release:check（新草稿应被阻断）；production 构建不能绕过门槛。

独立评审关注：虚假教育效果/书目归因、假选择、低龄可操作性、分龄外推、源码与 CMS 审核一致性、角色边界、分享与存储泄露、计时与重复操作、包体与运行环境。

代码基线5b66398已复评通过，PR #4远程CI通过。当前可交付内部草稿候选；真人签收、家庭真机体验与新主题平台审核仍为发布门槛，详见validation.md。

## 持续目标第一轮体验修正

2026-10-16 从已合入的 dfcec82 建立 codex/family-play-guidance。当前会话已成功创建持续目标，不创建周期任务。保留本机 project.config.json 改动。

修正示范被挤到屏外、只有静态答案，以及首次儿童/共玩设置后错误转入大人区的问题；补充当前题目独立演示、重播与生命周期清理、选项反馈，定点更新三条数学知识的来源定位。验收与精确评审状态见 validation.md；不以清单完成代替真人体验。

## 底部导航和个人体验

按用户最新反馈，首页直接进入内容，“我的”Tab集中头像、记录与偏好；页面总数6。原生Tab图标和儿童场景为原创绘制，成人卡片层级和字号入口已调整。头像为照护者主动选择的本机文件，不登录或上传；清理与恢复受测试约束。正式交付以本轮validation.md及精确提交独立评审为准。
