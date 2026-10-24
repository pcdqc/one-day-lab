# 六款设计稿与一比一还原：新会话交接

更新：2026-10-24，Asia/Singapore。用户本轮明确要求总结、更新文档、把经验写入 AGENTS.md，并新建一个会话接续完成所有游戏设计稿生成与还原。此文是当前入口；旧文中“最新/当前/暂停”保留历史，不覆盖本次授权。

## 当前增量（2026-10-24 16:30 SG，覆盖下文历史）

16:41增补：倒水7f2e8eb已由新Astra独立PASS_SCOPED，两项P2关闭；12文件白名单同步并核201源137dist全匹配，C30普通编译，240大字自然休息/准备、L1点按预览取消、滚动后拖柄底部选择/实际拖倒、确认水量及当前合格均观察。页头60px按钮继承8px padding导致22px两字竖排，拟仅改padding4px；check-water-v2r3.log1360/1360，WCSC新1项，input33cb0be7ed5faa2c3c2ef2fe78e80b1a89d9b681fe7d4a53172a36fd2a490145，待代码复评/原生复核。C29后段50条AX正文误抓焦点摘要，完整截图保留，C6曾完成第6条未入截图，须补捕获；native-c29.json列弱证据，不能据旧摘要算闭合。

当前试玩目录仍为2fe12001fa01b2694c1ab0d38fad0e58da195a1a。影子96f7604普通view实现、印书daa8f2a稳定说明行及2fe1200文案均独立代码PASS_SCOPED；影子设计V1r1已APPROVE_SCOPED。最终check-print-v3r3.log为1354/1354，WCC新1项，输入9ab11fcebbd62ceb81ad6f6ec6d23bc9e19c9d1fc0907f5706a2cdd8a7406342。25项source/dist受控同步，main-print-v3r3-full-match.json确认198源/134dist全匹配；影子包295055B、印书584029B、总3225738B。配置未接触。

C29普通编译新头，375大字印书L6：交付前取消/取回、交第一张后取消/取回均实际成功，家与山两页再次交齐；交齐后取消仍未验，因为自然休息先开始。C28原失败和日志点诊断保留，不因恢复响应就断言根因完全关闭。无断点/日志点残留。旧平台writeFile storage limit日志未清理。

C29从印书退出进入影子时routeDone/webviewId463错误再次出现，观察点Errors2/Warnings7；后续安静休息页稳定显示真实无局文案；随后已实际玩影子，见下段。c29-shadow-cold-rest-large375.png是空白导航中间帧，明确排除；有效静态页是同名前缀-settled.png。自然休息约15:43开始，未改计时、预算或记录。

影子C29已实玩：C1实际拖动合格、滚动后按钮/再拖动可用；C6近灯/中间两解均当前合格，两窗分别各1/2盏，中牌0盏。C4穿越被拒绝后合法向左到第3格；16:04自然有局休息，随后同页自动恢复且甲板第3格保留。C6完成后改动变为当前不合格，切换别关后操作列表仍显示第6关曾完成，历史与当前分离已观察。240×600大字C4最近相邻把手可准确选乙，跨板拒绝、合法右拖、滚动后左移均成功；C5转板合格且横影覆盖横牌/下窗留亮已观察。设备切换触发重载，不能当onResize。见native-c29.md/actions；按住试摆、48px原生几何测量、失败回退和完整对照仍待验。

倒水设计V2r1已APPROVE_SCOPED，三片玻璃60403B及正式/预览/数字/静态休息已实施。ac4698c代码首审REVISE两项P2：拖柄底部12px未纳入松手命中；selector测量失败未进入数字回退。V2r2现修复为共享8px间距/56px高度、当前身份下一次性数字回退并保留显示确认/图形重试；新增底部内外边界、滚动、异常/无效rect和过期回调测试。Page56/56，完整check-water-v2r2.log为1360/1360，WCC/WCSC各1新编译。输入84bfa906f9435fea10cc786cab7eb402fc86f5c4a8ddaed888bc61f4263a4ebc，水包104530B，总3289913B。待新Astra代码会话对修复提交复评，尚未同步或原生。

用户16:30要求长历史Astra换新会话。AGENTS.md已记录轮换规则；旧方案/代码会话保留作证据，下一轮代码复评新建Astra，后续新游戏方案也新建，精简交接而不fork全历史；仍最多一个活跃评审。

## 目标与完成标准

范围是当前六款六关游戏：拼路送伞、小街印书铺、影子搭搭乐、山泉分水站、咔哒出发箱、小小平衡台。保留旧游戏和家庭观察目标，不扩新游戏。逐款完成真实状态对应的设计稿、Astra具体方案批准、素材导出与实现、同视口同状态原稿/原生对照、适用检查与独立代码复评、PR/CI及受控主树同步。最终交付可在本机微信开发者工具试玩的内部版本。96是既定专业评审目标，不是自动验收或一比一证明；有差距须列出，不反画当前实现冒充目标，不虚构真人理解/趣味/复玩/内容权利适龄签收。

## 工作目录与版本（接手先重核）

- 唯一实施目录：`/Users/johnsig/github/one-day-lab-cms-review-queue`，分支`codex/road-toy-art-20261023`；产品头与运行输入以顶部当前增量为准。C28冻结143动作/50图；C29继续记录当前头。
- 微信实际加载：`/Users/johnsig/github/one-day-lab-family`，Git仍detached `69aba6623ae90f9683eb4f6d1b08660004f8693f`，有受保护配置WIP、原文档WIP及受控source/dist覆盖。不可reset/checkout覆盖，不在此树批量提交。Git基线不是正在运行产品的版本。
- 当前源/dist白名单版本及数量见顶部增量与`main-print-v3r3-full-match.json`；Git基线不代表运行覆盖版本。
- PR152仍OPEN/DRAFT，head `be3d00f3eb674c0c97a467ab70b1122f0e5f8ad8`、分支 `codex/road-delivery-six-levels-20261022`，不是当前美术分支。不得把旧CI当当前通过，也不盲目推当前头到旧PR。后续集成前核共同祖先、净差异和远程状态。
- 原五款工作树均保留，当前不唤醒旧开发会话；产品已集成在实施树，避免从旧分支覆盖已集成修复。旧目录：one-day-lab-print-shop、shadow-play、water-share、packing-box、balance-workshop（均在/Users/johnsig/github）。
- 旧线程goal工具状态为usageLimited，不是已完成；不要声称仍自动运行或擅自改成complete。新会话按本次用户明确继续授权推进，保留未完成目标，不复制旧运行状态作证据。

## 六款真实进度

| 游戏 | 已有成果 | 本轮还缺什么 |
|---|---|---|
| 拼路送伞 | 六关；用户认可原稿；R1–R5材质/布局/角色/标题及安静休息已实现；C26复评通过；R6车辆方案批准并实施955b5ed，1317检查通过 | 精确头代码复评PASS_SCOPED；C27标准L1/大字L5首取送、自然休息自动恢复、空车原生斜角已观察，独立原生复评PASS_SCOPED。带伞斜角原生、最终逐区对照、当前头完整评分及集成待完成 |
| 小街印书铺 | 六关；v2具体合同APPROVE_SCOPED，18组54图及独立蓝布/托台已实施；异步修正v2r2独立代码PASS、1335/1335；C28标准L1印刷/交付/只读返回实际可用 | V3普通view已解决所测L1遮头，代码PASS_SCOPED；大字L5两版交付观察。新头L6两页交齐，交付前及第一张后取消/取回成功；交齐后取消、窄短屏、动画原生、逐区对照仍待做 |
| 影子搭搭乐 | 六关V1；v1/v2概念稿；空剧场源图/8块矩形候选256654B；真实几何研究v2 | 完整V1独立25组75图已REVISE两项：试摆改变横轨位置、目标/逐灯缺就地试摆标识；V1r1四状态12图已修正且APPROVE_SCOPED，明确批准普通view幕面；96f7604实施及代码复评通过，C29已验C1/C4/C5/C6及历史分离；完整对照和特殊失败仍待验 |
| 山泉分水站 | 六关；V2r1设计29组87图APPROVE_SCOPED；玻璃/等格实水预览已实施 | V2r2修复代码首审两项P2，1360/1360通过；新Astra代码复评、受控同步和原生待做 |
| 咔哒出发箱 | 六关V1；v1/v2概念稿 | 出口+y方向、垫2×2不可旋转、装饰格线不能像实体隔板，完整状态/窄屏合同；复审后实现 |
| 小小平衡台 | 六关V1；v1失败稿/v2修正稿 | 不重复盘中与梁上同一块；重侧下沉、真实孔位触点/预览、尺寸合同；复审后实现 |

R3拼路产品97a29c9曾获限定工作分96/100；不转授当前头或其他五款，不等于用户视觉认可。V1各款旧分仅历史，本轮五款美术尚未完整批准。影子新美术已进入产品；倒水已实施待复评，出发箱、平衡尚未实施。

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

历史方案：`01a16393-c1da-7311-8b68-c9f57cfb325e`（家庭游戏屋 UI 与 UE 专项优化）；历史代码：`01a16453-0058-78c0-8be4-3a8e1d89b84b`（Astra 拼路六关与影子独立代码审查）。均idle，保留供追溯。用户要求上下文较长后换新会话，已纳入AGENTS；倒水V2r2代码新会话：`01a16d08-2479-7d90-8a73-2d3d1ddf07a5`（Astra 分水站 V2r2 独立代码复评），冻结头7f2e8ebda0dac496e90da63b0d2c559669597823；下一游戏方案也新建。主线加最多一个活跃审查，旧父线不恢复产品写入。

用户授权通过cua_repl对本项目本机微信开发者工具普通编译、查看模拟器/对应Console及真实点击拖动；不扩到浏览器/CDP、替代接口、账号登录/权限或STOP资源。不要用shell/脚本操作UI。不得清缓存、清Console或删除记录，不改真实休息/时间/预算。project.config.json与project.private.config.json禁止读/hash/copy/write/stage（含Git blob），只允许名称状态观察。不得实际分享/正式发布/生成手机码。保留全部原WIP、旧游戏、分支工作树历史，不运行git add .、reset --hard、clean或批量同步根目录。主树原文档只加新入口，不覆盖既有WIP。
