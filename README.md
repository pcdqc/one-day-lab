# 一起长大 · 家庭游戏屋

基于原“一日实验室”工程重做的亲子主题微信小程序 **0.2.0 内部候选版**。当前处于分析开发与验证阶段，没有每日运营定时任务。新内容全部为草稿，旧课程签收不适用；已生成临时内部预览；未上传体验版、提审或发布本主题。

最新内容为rev32/v23；v18/v20/v21/v22/v23新文案实际界面和新预览待补核。已交付版本、精确摘要与未完成项统一见[当前状态](docs/parent-child/status.md)，旧预览不沿用。

## 已实现

- 养育者、孩子、亲子共玩三个入口；父母/祖辈/其他照护者设置，大字模式。
- 七个年龄段、78条知识、128个原创场景/题、57份来源；按具体问题、年龄/主题/关键词浏览与收藏，内部查看答案和依据。
- 八个四回合回应情境：三种回应策略、上一轮策略冷却、状态变化、不同结局与续玩。
- 3–6岁三个小游戏：数量小厨房、规律小火车、图字小花园，含自由搭建；提示后可重试、可退出，全部默认开放。
- 六项同机合作任务：实际分点心、两人动作编排、交换角色找形状；无身份资料的异步同题分享。没有实时房间或自动成绩互传。
- 本机游戏记录、跨页面休息计时、本机清除；无登录、广告、内购、网络统计和后端服务。
- 本机CMS：书目/知识/场景/题目/来源编辑、关联核对、年龄覆盖与来源使用统计、校验和导入/导出。100候选书目中13部有节选阅读记录、0部全文；编辑和AI核对不等于真人签收。

这些功能不证明学习效果或孩子会喜欢。第一版只提供有限样本，不是从婴儿到大学的完整课程；书单尚未核验的版本不会冒充已读引用。

## 开发和体验

Node.js 22.22+，npm，微信开发者工具。

```sh
npm ci
npm run check
npm run family:cms
```

构建在 `miniprogram/dist/`；开发者工具打开仓库根目录。仓库保留 `touristappid`；需要真机预览时仅在本机配置已授权 AppID，不提交真实账号配置。

CMS 打开 http://127.0.0.1:4177 。只绑定本机，无账号、无写入服务器接口；编辑暂存页面，务必导出。将导出文件导入仓库：

```sh
npm run family:import -- /absolute/path/family-draft.json
npm run check
npm run family:review
npm run family:packet
```

`artifacts/family-review.md` 是完整可读审核材料；`family:packet` 生成精确摘要和空签收字段。来源、规则、页面和构建依赖都在摘要范围。修改会使旧签收失效。

`npm run release:check` 与 `npm run build:production` 在缺少新内容真人签收时**应当失败**。普通构建可内部运行草稿；草稿与签收状态保留在CMS和审核材料，不在应用主流程展示审核横幅。签收方式及真机/平台门槛见 [开发与发布](docs/operations.md)。

## 文档与目录

- [当前目标](docs/parent-child/goal.md) · [设计](docs/parent-child/design.md) · [研究与书目](docs/parent-child/research.md)
- [实施清单](docs/parent-child/implementation.md) · [验证证据](docs/parent-child/validation.md)
- `content/family/`：原创题库、故事、合作任务和来源
- `packages/family/src/`：可独立测试的玩法、计时、邀请规则
- `miniprogram/src/pages/family-*`：当前六个小程序页面
- `tools/family-cms/`：本机题库工作台
- `scripts/family-*`：共享校验、审核摘要、导入和完整审核包

旧产品源码、测试及文档保留供追溯，已不在当前页面导航中。[旧版说明](docs/2026-10-15-legacy-readme.md)仅是历史状态。
