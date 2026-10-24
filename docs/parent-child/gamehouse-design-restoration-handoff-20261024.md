# 六款设计稿与一比一还原：新会话交接

更新：2026-10-24，Asia/Singapore。用户本轮明确要求总结、更新文档、把经验写入 AGENTS.md，并新建一个会话接续完成所有游戏设计稿生成与还原。此文是当前入口；旧文中“最新/当前/暂停”保留历史，不覆盖本次授权。

## 当前增量（覆盖下文旧的进行中状态）

影子已本地提交96f760482525687e7978ea84877fc089c0e9817c，精确代码复评正在既有代码Astra会话进行；设计会话idle。主树仍a3fc427输入，尚未同步。印书新增小修：将字盘前按钮说明始终保留，避免scroll测量的directTouch false/true在按钮上方插入/移除一行；1354/1354、WCC新1项通过，输入51e74fad677bdeb1f1b0cd05cf0480c382e125d7ed093da8f6c1b359a2523f4a。它已消除可复现模板布局不稳定，原生取消是否恢复仍待新头验证，不宣称根因完全关闭。

原生Wxml picker实际命中cancel按钮（disabled=false、token88），排除了该观察点被另一节点覆盖。只读非暂停日志点对tools动作输出，取消未输出；日志点随后已移除，No breakpoints/Not paused。Console还观察到平台writeFile storage limit日志，虽计数Errors0，不能声称没有错误文本；未清缓存/日志/记录。再次进入自然休息。

影子完整重验1353/1353、WCC/WCSC各1新编译通过，输入75badf59e0143fdebf15e402d527bbe3dc464612f071679c19d189e2336312fe；包295055B，总3225793B。下一步提交精确代码复评，尚未同步/原生。印书只读非暂停日志点已成功建立：正常操作按钮有PRINT_ACTION_ENTRY，而可见取消点击无入口日志，需继续命中路径诊断；不能据此直接断言布局根因。

印书运行头仍为a3fc427，未重编译：C28大字L6两张实际交齐，已查看保留的家页；自然休息后取回曾恢复，随后取消无响应复现，根因待定位。AppData Editing旧值不能作为实时守卫证据。C28索引已刷新到133动作、49张截图，误命名休息图明确排除，未笼统标为整项通过。

影子V1r1设计已APPROVE_SCOPED。普通view幕面及八块边框已实施为未提交WIP；33项Page专项通过。首轮完整1350/1353，三项失败来自实际runtime测试仍使用旧Canvas/48px轨道模拟；已适配新测量和渲染确认，runtime专项9/9通过，完整重验待完成。尚未代码复评、同步或原生验收。两条既有Astra会话均idle；印书限定诊断未确认根因。

## 目标与完成标准

范围是当前六款六关游戏：拼路送伞、小街印书铺、影子搭搭乐、山泉分水站、咔哒出发箱、小小平衡台。保留旧游戏和家庭观察目标，不扩新游戏。逐款完成真实状态对应的设计稿、Astra具体方案批准、素材导出与实现、同视口同状态原稿/原生对照、适用检查与独立代码复评、PR/CI及受控主树同步。最终交付可在本机微信开发者工具试玩的内部版本。96是既定专业评审目标，不是自动验收或一比一证明；有差距须列出，不反画当前实现冒充目标，不虚构真人理解/趣味/复玩/内容权利适龄签收。

## 工作目录与版本（接手先重核）

- 唯一当前实施目录：`/Users/johnsig/github/one-day-lab-cms-review-queue`；既有隔离工作树，分支 `codex/road-toy-art-20261023`。当前印书已同步产品头 `a3fc427f62dd8dae65d42cdddcf6a24388b00f7f`（V3r1）；V3普通view与r1格宽/页头修正均独立代码PASS_SCOPED，1348/1348。C28大字L5已实际两版交付；L6首张已交，换纸后取回/取消按钮无响应仍待定位。当前自然休息，未改预算。前一拼路产品955b5ed、清单修正e89d323。
- 微信实际加载：`/Users/johnsig/github/one-day-lab-family`，Git仍detached `69aba6623ae90f9683eb4f6d1b08660004f8693f`，有受保护配置WIP、原文档WIP及受控source/dist覆盖。不可reset/checkout覆盖，不在此树批量提交。Git基线不是正在运行产品的版本。
- 最后运行输入 `f746c627f47f83b98c18798245719d78c78b610fc32cb6b5c367aaf433bd6b8e`；190源/126dist均匹配。印书584084B、总2968794B。`main-print-v3r1-full-match.json`为白名单证据，不接触配置。
- PR152仍OPEN/DRAFT，head `be3d00f3eb674c0c97a467ab70b1122f0e5f8ad8`、分支 `codex/road-delivery-six-levels-20261022`，不是当前美术分支。不得把旧CI当当前通过，也不盲目推当前头到旧PR。后续集成前核共同祖先、净差异和远程状态。
- 原五款工作树均保留，当前不唤醒旧开发会话；产品已集成在实施树，避免从旧分支覆盖已集成修复。旧目录：one-day-lab-print-shop、shadow-play、water-share、packing-box、balance-workshop（均在/Users/johnsig/github）。
- 旧线程goal工具状态为usageLimited，不是已完成；不要声称仍自动运行或擅自改成complete。新会话按本次用户明确继续授权推进，保留未完成目标，不复制旧运行状态作证据。

## 六款真实进度

| 游戏 | 已有成果 | 本轮还缺什么 |
|---|---|---|
| 拼路送伞 | 六关；用户认可原稿；R1–R5材质/布局/角色/标题及安静休息已实现；C26复评通过；R6车辆方案批准并实施955b5ed，1317检查通过 | 精确头代码复评PASS_SCOPED；C27标准L1/大字L5首取送、自然休息自动恢复、空车原生斜角已观察，独立原生复评PASS_SCOPED。带伞斜角原生、最终逐区对照、当前头完整评分及集成待完成 |
| 小街印书铺 | 六关；v2具体合同APPROVE_SCOPED，18组54图及独立蓝布/托台已实施；异步修正v2r2独立代码PASS、1335/1335；C28标准L1印刷/交付/只读返回实际可用 | V3普通view已解决所测L1遮头，代码PASS_SCOPED；大字L5两版交付观察。L6首张交付后取回/取消无响应待定位；完整L6、窄短屏、动画原生、逐区对照仍待做 |
| 影子搭搭乐 | 六关V1；v1/v2概念稿；空剧场源图/8块矩形候选256654B；真实几何研究v2 | 完整V1独立25组75图已REVISE两项：试摆改变横轨位置、目标/逐灯缺就地试摆标识；V1r1四状态12图已修正且APPROVE_SCOPED，明确批准普通view幕面；未改产品 |
| 山泉分水站 | 六关V1；v1概念稿 | 三容器单位几何一致、水位/ghost区别、源罐减少预览，避免背景暗示无限水；复审后实现 |
| 咔哒出发箱 | 六关V1；v1/v2概念稿 | 出口+y方向、垫2×2不可旋转、装饰格线不能像实体隔板，完整状态/窄屏合同；复审后实现 |
| 小小平衡台 | 六关V1；v1失败稿/v2修正稿 | 不重复盘中与梁上同一块；重侧下沉、真实孔位触点/预览、尺寸合同；复审后实现 |

R3拼路产品97a29c9曾获限定工作分96/100；不转授当前头或其他五款，不等于用户视觉认可。V1各款旧分仅历史，本轮五款美术尚未完整批准。除拼路/印书外，其余四款新美术还未进入产品。

## 接手最小阅读与证据索引

先读实施树和主树AGENTS.md、本交接，必要时读取 ~/.codex/guidance/engineering.md、product-ui.md、delegation.md。旧目标保留在gamehouse-iteration-goals.md、road-delivery-goal.md；详细历史只按需要读gamehouse-ui-series-20261024.md。

以下相对实施树 `artifacts/gamehouse-ui-series-20261024/`：
- 五稿/完整prompt：`prompts.json`、`design-audit.md`、`astra-direction.md/json`；各游戏 `*-design-v*.png`（平衡命名 `balance-workshop-v*-design.png`）。后续v2不等于已获批。
- C28持续更新，以 `native-c28-actions.json` 和 `print-v3-native-findings.md` 最新条目为准；index文件尚待刷新。旧r3/r4九条rawHead修正仍保留；V3/r1分别按前缀/编译记录分组。两张误命名failure/stalled图实际是休息页，不能用作故障截图。当前375大字L6自然休息。
- 印书当前：`print-v2r2-code-review.md/json`有限PASS；`print-v2r2-native-clip-finding.md`及C28标准L1截图记录越界；v2r3同场景仍失败。`check-print-v2r3.log`1335/1335，`build-print-v2r3.json`、`main-print-v2r3-full-match.json`189/126。`native-c28-actions.json`逐动作注明版本；旧入口不算新头实玩。
- 印书早期实施：`check-print-v2.log`1323/1323；`build-print-v2.json`、`verification-print-v2.json`；`sync-print-v2.json`12项及`main-print-v2-full-match.json`189/126全匹配。`print-v2-code-review.md/json`原三P2与`print-v2r1-code-review.md/json`后续no-op P2均保留，至v2r2关闭。
- 印书v2：`print-ui-complex-review.md/json`记录首轮REVISE；`print-ui-complex-contract-v2.md`、`print-ui-complex-study-v2.mjs`、`print-ui-complex-v2-dimensions.json`与54张v2图，已送原设计会话有限复评。原稿冻结；v2已获APPROVE_SCOPED并实施8632a27。
- 印书新增：`print-ui-complex-contract.md`、`print-ui-complex-study.mjs`、`print-ui-complex-dimensions.json`及42张`print-ui-complex-*.png`；`print-blue-cloth-source.png/candidate.jpg/candidate.json`、`print-platen-candidate.png/json`。这些是独立设计稿，不是原生结果。
- 印书早期：`print-ui-direction-review.md/json`、`print-ui-layout-plan.md`、`print-ui-target-dimensions.json`、三张`print-ui-target-*.png`、`print-ui-stage-contract-draft.md`、`print-ui-state-matrix.json`、`print-ui-state-atlas.png`。14状态研究不是全页尺寸稿/原生。
- 拼路认可原稿在另一目录 `artifacts/road-toy-art-20261023/approved-design.png`；最新可比原生在C27；`road-r3-design-native-comparison.jpg`是旧R3对照，不代表R5最新标题。
- 当前复评：`road-rest-design-review.md/json`、`road-rest-code-review.md/json`、`native-c26-review.md/json`；检查 `check-rest-final.log`，构建 `build-rest-final.json`、`verification-rest-final.json`、`main-rest-final-full-match.json`。
- C26：`native-c26.md/json`、`native-c26-actions.json`；21张裁图/150条操作，按R4、初版R5、修复R5和当前产品分组。严禁整体迁移到当前SHA。误命名的L5-delivery及full副本是断路，375-large非settled是导航中间帧，均排除；delivery-confirmed/both-delivered才有效。
- R6车辆已获批并实施：`road-r6-truck-source.png`、`road-r6-truck-prompt.txt`、`export-road-r6-truck.py`、`road-r6-truck-candidate.png/json`、`road-r6-truck-study.png/mjs`。握点已按66/240、63.5/127校准；场景等比60×31.75，local(-12.25,0)，向量回退9。来源为内置image_gen，本地Pillow矩形导出；不是从原稿恢复完整PSD。

## 当前原生已验与保留问题

当前R6：C27标准L1/大字L5首委托取送、空车非正交转角已观察。04:25:48Z自然休息中断L5，同页等候十分钟后自动恢复，G道路与库存保留；继续操作成功送达。未完成两关归还委托，未捕获原生带伞斜角。Console末次Errors0/Warnings11，不宣称全程无错误；原生独立复评已PASS_SCOPED。详见native-c27.md/json/actions及road-r6-code-review.md/json。

旧bae5baf可按未变输入复用的证据：375标准L5两份委托真实完成；11:41自然休息触发，375标准/大字有局，240/301/430大字重载后无局文案；去风景、去可见秒数、两个退出及再进仍休息真实验证。240内容无需滚动即可退出，不能当作溢出滚动PASS。观察点Errors0，存在Warnings，未清Console。此为旧轮状态；C27已恢复375大字并完成L5首委托。

未完成：真实读屏、溢出滚动、真实不重载onResize、部分装饰加载失败/恢复及物理手机；C25曾routeDone/webviewId错误，C26操作恢复但根因未知。旧版相关通过可按净差异解释复用，不能改写旧截图SHA。更早各关证据按版本在历史文档，不要求无差别全重跑。没有儿童/家庭观察证据。

## 下一步按顺序执行

1. 确认本交接、代码和主树白名单一致；不要重新生成所有已有图。将六款进度建为明确可更新状态表，先用实际规则校对已有稿。
2. 收束拼路示例：R6车辆与握点已实施、代码复评通过；接收C27原生复评，并对照认可稿列剩余整页差异。不重复已通过检查，不把纯审计无限循环当产品进展。
3. 紧接印书：print-ui-complex-contract-v2.md及v2尺寸JSON/图修正首轮三个REVISE：入口、交付进度、实际槽位与窄屏回退。设计Astra已APPROVE_SCOPED；已实施并修正异步问题；先解决C28 Canvas越界遮页头（保留v2r3失败），再继续大字L5/L6、窄短屏及原稿对照。
4. 再按影子→分水→出发箱→平衡逐款校正稿、生成缺少的独立素材并实现。可先批量做轻量设计准备；实际重工作与Astra串行，以主线+最多一个工作/审查会话为上限，禁止恢复五路CPU高并发。
5. 每款交付明确认可设计版本、规则可达状态、可复现导出、实现SHA、检查、原生对照、差距、独立评审和适用评分。全部完成后执行授权PR/CI/受控同步和内部验收，不生成二维码、不正式发布。

## Astra会话与资源边界

方案：`01a16393-c1da-7311-8b68-c9f57cfb325e`（家庭游戏屋 UI 与 UE 专项优化）。代码：`01a16453-0058-78c0-8be4-3a8e1d89b84b`（Astra 拼路六关与影子独立代码审查）。两者均gpt-6-astra；设计会话idle（V1r1 APPROVE_SCOPED）；代码会话正在限定诊断印书L6按钮无响应，尚无确认根因；复用既有独立会话，用户/AGENTS授权必要复评。最多唤醒其中一个，不同时启动。新接续会话是唯一实施主线，旧父线交接后停止产品写入。

用户授权通过cua_repl对本项目本机微信开发者工具普通编译、查看模拟器/对应Console及真实点击拖动；不扩到浏览器/CDP、替代接口、账号登录/权限或STOP资源。不要用shell/脚本操作UI。不得清缓存、清Console或删除记录，不改真实休息/时间/预算。project.config.json与project.private.config.json禁止读/hash/copy/write/stage（含Git blob），只允许名称状态观察。不得实际分享/正式发布/生成手机码。保留全部原WIP、旧游戏、分支工作树历史，不运行git add .、reset --hard、clean或批量同步根目录。主树原文档只加新入口，不覆盖既有WIP。
