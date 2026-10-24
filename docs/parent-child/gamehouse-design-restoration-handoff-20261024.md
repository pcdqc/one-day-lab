# 六款设计稿与一比一还原：新会话交接

更新：2026-10-24，Asia/Singapore。用户本轮明确要求总结、更新文档、把经验写入 AGENTS.md，并新建一个会话接续完成所有游戏设计稿生成与还原。此文是当前入口；旧文中“最新/当前/暂停”保留历史，不覆盖本次授权。

## 目标与完成标准

范围是当前六款六关游戏：拼路送伞、小街印书铺、影子搭搭乐、山泉分水站、咔哒出发箱、小小平衡台。保留旧游戏和家庭观察目标，不扩新游戏。逐款完成真实状态对应的设计稿、Astra具体方案批准、素材导出与实现、同视口同状态原稿/原生对照、适用检查与独立代码复评、PR/CI及受控主树同步。最终交付可在本机微信开发者工具试玩的内部版本。96是既定专业评审目标，不是自动验收或一比一证明；有差距须列出，不反画当前实现冒充目标，不虚构真人理解/趣味/复玩/内容权利适龄签收。

## 工作目录与版本（接手先重核）

- 唯一当前实施目录：`/Users/johnsig/github/one-day-lab-cms-review-queue`；既有隔离工作树，分支 `codex/road-toy-art-20261023`。交接前文档头 `7578fd17a139dd1d7433c99153ff292491a1e142`；本次交接文档提交会再前进。当前产品头 `bae5bafc52225a2051accb48d582a590b79f3f68`，1317/1317检查通过，WCC/WCSC受影响项通过，未变项复用。
- 微信实际加载：`/Users/johnsig/github/one-day-lab-family`，Git仍detached `69aba6623ae90f9683eb4f6d1b08660004f8693f`，有受保护配置WIP、原文档WIP及受控source/dist覆盖。不可reset/checkout覆盖，不在此树批量提交。Git基线不是正在运行产品的版本。
- 最后运行输入 `31578ed674a49ee2eedd6a925609b844fc5aaf9eacc915ddf16305fb005900d3`；186源/124dist均匹配。路包628254B，总2430305B。验证脚本 `artifacts/gamehouse-ui-series-20261024/verify-main-build.mjs rest-final` 只使用白名单，不接触配置。
- PR152仍OPEN/DRAFT，head `be3d00f3eb674c0c97a467ab70b1122f0e5f8ad8`、分支 `codex/road-delivery-six-levels-20261022`，不是当前美术分支。不得把旧CI当当前通过，也不盲目推当前头到旧PR。后续集成前核共同祖先、净差异和远程状态。
- 原五款工作树均保留，当前不唤醒旧开发会话；产品已集成在实施树，避免从旧分支覆盖已集成修复。旧目录：one-day-lab-print-shop、shadow-play、water-share、packing-box、balance-workshop（均在/Users/johnsig/github）。
- 旧线程goal工具状态为usageLimited，不是已完成；不要声称仍自动运行或擅自改成complete。新会话按本次用户明确继续授权推进，保留未完成目标，不复制旧运行状态作证据。

## 六款真实进度

| 游戏 | 已有成果 | 本轮还缺什么 |
|---|---|---|
| 拼路送伞 | 六关；用户认可原稿；R1–R5材质/布局/角色/标题及安静休息已实现；当前限定代码和C26原生复评通过 | 仍非完整一比一：车辆候选尚未批准/替换；最终逐区对照、受影响剩余验证、当前头完整评分及集成待完成 |
| 小街印书铺 | 六关V1；模型首稿、真实mask三尺寸稿、14状态图与阶段合同草稿 | Astra仅APPROVE_DIRECTION_ONLY；补复杂文字/套印/已交页与窄屏阶段布局，整页批准后实现 |
| 影子搭搭乐 | 六关V1；v1/v2概念稿 | 上次具体稿REVISE；真实投影尺寸/目标窗比例、选中/预览与实态、尺寸合同需重新对照后复审 |
| 山泉分水站 | 六关V1；v1概念稿 | 三容器单位几何一致、水位/ghost区别、源罐减少预览，避免背景暗示无限水；复审后实现 |
| 咔哒出发箱 | 六关V1；v1/v2概念稿 | 出口+y方向、垫2×2不可旋转、装饰格线不能像实体隔板，完整状态/窄屏合同；复审后实现 |
| 小小平衡台 | 六关V1；v1失败稿/v2修正稿 | 不重复盘中与梁上同一块；重侧下沉、真实孔位触点/预览、尺寸合同；复审后实现 |

R3拼路产品97a29c9曾获限定工作分96/100；不转授当前头或其他五款，不等于用户视觉认可。V1各款旧分仅历史，本轮五款美术尚未完整批准。其余五款新美术还未进入产品。

## 接手最小阅读与证据索引

先读实施树和主树AGENTS.md、本交接，必要时读取 ~/.codex/guidance/engineering.md、product-ui.md、delegation.md。旧目标保留在gamehouse-iteration-goals.md、road-delivery-goal.md；详细历史只按需要读gamehouse-ui-series-20261024.md。

以下相对实施树 `artifacts/gamehouse-ui-series-20261024/`：
- 五稿/完整prompt：`prompts.json`、`design-audit.md`、`astra-direction.md/json`；各游戏 `*-design-v*.png`（平衡命名 `balance-workshop-v*-design.png`）。后续v2不等于已获批。
- 印书：`print-ui-direction-review.md/json`、`print-ui-layout-plan.md`、`print-ui-target-dimensions.json`、三张`print-ui-target-*.png`、`print-ui-stage-contract-draft.md`、`print-ui-state-matrix.json`、`print-ui-state-atlas.png`。14状态研究不是全页尺寸稿/原生。
- 拼路认可原稿在另一目录 `artifacts/road-toy-art-20261023/approved-design.png`；最新可比原生在C26；`road-r3-design-native-comparison.jpg`是旧R3对照，不代表R5最新标题。
- 当前复评：`road-rest-design-review.md/json`、`road-rest-code-review.md/json`、`native-c26-review.md/json`；检查 `check-rest-final.log`，构建 `build-rest-final.json`、`verification-rest-final.json`、`main-rest-final-full-match.json`。
- C26：`native-c26.md/json`、`native-c26-actions.json`；21张裁图/150条操作，按R4、初版R5、修复R5和当前产品分组。严禁整体迁移到当前SHA。误命名的L5-delivery及full副本是断路，375-large非settled是导航中间帧，均排除；delivery-confirmed/both-delivered才有效。
- 车辆仅候选：`road-r6-truck-source.png`、`road-r6-truck-prompt.txt`、`export-road-r6-truck.py`、`road-r6-truck-candidate.png/json`、`road-r6-truck-study.png/mjs`。新图握点未校准，不直接替换。来源为内置image_gen，本地Pillow矩形导出；不是从原稿恢复完整PSD。

## 当前原生已验与保留问题

当前bae5baf：375标准L5两份委托真实完成；11:41自然休息触发，375标准/大字有局，240/301/430大字重载后无局文案；去风景、去可见秒数、两个退出及再进仍休息真实验证。240内容无需滚动即可退出，不能当作溢出滚动PASS。观察点Errors0，存在Warnings，未清Console。最后恢复375、大字，停在休息页；这是当时状态，接手须重新观察，可能已自然到期。

未完成：当前头自然到期恢复、真实读屏、溢出滚动、真实不重载onResize、部分装饰加载失败/恢复及物理手机；C25曾routeDone/webviewId错误，C26操作恢复但根因未知。旧版相关通过可按净差异解释复用，不能改写旧截图SHA。更早各关证据按版本在历史文档，不要求无差别全重跑。没有儿童/家庭观察证据。

## 下一步按顺序执行

1. 确认本交接、代码和主树白名单一致；不要重新生成所有已有图。将六款进度建为明确可更新状态表，先用实际规则校对已有稿。
2. 收束拼路示例：对照认可稿与当前原生，针对车辆等剩余差距出局部小样与握点合同，复用Astra方案会话批准后实现；同步收集受影响欠缺证据，独立代码/原生复评。不要把纯审计无限循环当产品进展。
3. 紧接印书：现有14状态素材继续补375大字L5、320大字短屏、复杂字盘/两页历史/只读返回及阶段交互尺寸稿。取得具体整页批准后实施，而不是再写同义方案。
4. 再按影子→分水→出发箱→平衡逐款校正稿、生成缺少的独立素材并实现。可先批量做轻量设计准备；实际重工作与Astra串行，以主线+最多一个工作/审查会话为上限，禁止恢复五路CPU高并发。
5. 每款交付明确认可设计版本、规则可达状态、可复现导出、实现SHA、检查、原生对照、差距、独立评审和适用评分。全部完成后执行授权PR/CI/受控同步和内部验收，不生成二维码、不正式发布。

## Astra会话与资源边界

方案：`01a16393-c1da-7311-8b68-c9f57cfb325e`（家庭游戏屋 UI 与 UE 专项优化）。代码：`01a16453-0058-78c0-8be4-3a8e1d89b84b`（Astra 拼路六关与影子独立代码审查）。两者均gpt-6-astra、交接时idle；复用既有独立会话，用户/AGENTS授权必要复评。最多唤醒其中一个，不同时启动。新接续会话是唯一实施主线，旧父线交接后停止产品写入。

用户授权通过cua_repl对本项目本机微信开发者工具普通编译、查看模拟器/对应Console及真实点击拖动；不扩到浏览器/CDP、替代接口、账号登录/权限或STOP资源。不要用shell/脚本操作UI。不得清缓存、清Console或删除记录，不改真实休息/时间/预算。project.config.json与project.private.config.json禁止读/hash/copy/write/stage（含Git blob），只允许名称状态观察。不得实际分享/正式发布/生成手机码。保留全部原WIP、旧游戏、分支工作树历史，不运行git add .、reset --hard、clean或批量同步根目录。主树原文档只加新入口，不覆盖既有WIP。
