# 《影子搭搭乐》验收与证据记录

2026-10-22，`shadow-contract-v1` / 实施候选 `shadow-impl-v1`，内容仍为 draft。**六关产品实现已落盘，独立 Astra 方案已 PASS；独立代码审查、原生验收、96 分与真人证据尚未取得。** 当前唯一开发树 `/Users/johnsig/github/one-day-lab-shadow-play`，分支 `codex/shadow-play-six-levels-20261022`，基线 `69aba6623ae90f9683eb4f6d1b08660004f8693f`。未提交，精确输入以本目录专用 artifacts 的 `implementation-manifest.json` 为准，不能把基线 SHA 当产品实现 head。

## 方案回执和文件清单

父线转交独立 Astra 会话 `01a163f8-6564-7283-8b64-8c2c0fe09124`、turn `01a163f8-68eb-7870-ab07-59b3843229cb` 的明确方案 PASS，并授权实施。绑定原方案 SHA256 `a46613017bd103d0b2f6b90b70c4858ecaf5ce37edc25ba75463c86e4899d9a7`、原验收 SHA256 `2994c798389f192ae7adb7b8700578a07ffabc2c47a7cf22a64736c3501a07ec`；原文与原 manifest 保留在 `artifacts/shadow-play-20261022/approved-contract/`。当前文档更新实施证据，不改变获批坐标、动作域或目标。

| 可追踪文件 | 当前内容 |
| --- | --- |
| packages/family/shadow-play.ts | 六关定义、离散动作、整条路径碰撞检查、二维全区域判定、每灯多板并集/多灯共同暗区交集、渲染分区 |
| miniprogram/src/subpackages/shadow-play/play/play.ts | 准备/预算/休息/epoch、输入令牌、预览/提交、点按/拖动、取消、撤销20步、选关保留、退出失败恢复 |
| 同目录scene.ts、presentation.ts | Canvas几何绘制、来源边界和名称、18/22字、任务与因果反馈 |
| 同目录play.wxml、play.wxss、play.json | 48px把手/按钮、板形方向、当前槽/禁用原因、幕外目标名/来源数、原生view降级、可滚动页面 |
| scripts/shadow-play-design-check.mjs | 可追踪的获批目录/24轨迹及独立整数射线oracle；不导入产品投影或渲染，CI不依赖ignored研究文件 |
| tests/family-shadow-play.test.mjs | 全148合法状态与oracle逐目标一致、24轨迹、非法动作、知识对照、字形大小与绘制无副作用 |
| tests/family-shadow-play-page.test.mjs | 实际可见/可用WXML按钮驱动、六关、降级、手势、陈旧输入/测量、恢复、预算守卫模拟 |

父线的 `family.ts`、`family-runtime.ts` 是迁移来的只读依赖快照；本线未修改。入口 `/subpackages/shadow-play/play/play` 尚由父线统一注册到 app/home/package-layout。未改共享入口、其他游戏、sparse设置或任何AppID配置，未commit/push/PR/发布/分享/生成手机码。

## shadow-impl-v1工程证据与边界（历史快照）

全部命令在上述独立树显式执行，日志位于 `artifacts/shadow-play-20261022/`。这些是工程/模拟证据，不能称原生点击、儿童或真人通过。

| 检查 | 当前结果 | 能证明与限制 |
| --- | --- | --- |
| `node --experimental-strip-types --test tests/family-shadow-play.test.mjs tests/family-shadow-play-page.test.mjs` | 20/20，exit 0 | 正式规则、真实模板状态、Page模拟时序；不证明原生排版/滚动/命中 |
| `node scripts/shadow-play-design-check.mjs` | exit 0 | 148合法/112初态可达，六关可达成功数3、3、3、4、3、3，24轨迹与预期一致 |
| 官方WCC定向编译play.wxml | exit 0 | 当前WXML被本机官方编译器接受；不是微信工具实际点击 |
| 官方WCSC定向编译play.wxss | exit 0 | 当前WXSS被本机官方编译器接受；不是实际字体/布局验收 |
| TypeScript | 标准生成出版数据后exit 0 | 本树源代码类型检查，详见首次缺生成文件的历史 |
| `npm run check` | 825/825，exit 0 | 共享入口尚未注册影子分包；即使通过也不等于新分包已被完整构建接入 |
| 专用`bundleMiniProgram`隔离正常分包 | exit 0；JS21,336字节，静态13,287字节，共34,623字节 | 小于96KiB实验预算，runtime保持外部主facade；最终主包增量/两款累计预算待父线集成 |

官方工具路径分别是 `/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/wcc` 和同目录 `wcsc`；命令只传本游戏WXML或WXSS，stdout产物写专用 `wcc.js`/`wcsc.js`，stderr写专用日志。当前WXML SHA256：`ef877492ad7a937fde5da7efddf5650a6dc9d4cd1a374d47562ee770f842f77d`。

`verification-receipt.json` 记录命令/退出码，`bundle-receipt.json` 记录隔离闭包与容量，`implementation-manifest.json` 绑定最终独占输入。完整check的本地构建沿用基线app入口，不包含影子TS入口；未注册的静态文件可能被归入主包，因此其包体报告不能当成最终影子分包或累计预算报告。

## 六关与交互证据

- 独立oracle不使用绘制或产品投影函数。全部阴影边界/目标边界在1/8网格，1/16节点与区间中点完整覆盖每个常值区；边界为闭集，亮窗不能碰影边。C4分清72合法状态与初态36可达状态，其中4解，不能把换名后的另一分量计作可达解。
- 每关主解、不同终态解、反例、原位恢复均按正式动作重放。C2所有仅平移状态无法补高牌高度；C3同向挪板/挪灯的影心方向相反；C4反例挡住中窗；C5所有竖板平移无法代替旋转；C6只遮一灯仍有光，两个有效深度的两侧窗分别1盏与2盏照到。
- C1默认方板；把手为48px控件并展示板形，移动/转板后小图形跟随状态；影幕是结果区，幕外固定48px行显示目标名和照到的盏数，Canvas/降级共用。预览达到目标不更改已提交状态、曾完成或撤销栈。
- Page模拟从实际WXML当前可见/可用按钮获取动作凭据，不再只搜索按钮字样。当前深度槽禁用且保持选中；越界/碰板禁用附可见原因。六关按钮通关在Canvas正常和从开始不可用两种路径均模拟完成。
- 手势8px确认横向后才通过`page-meta`锁页面滚动；纵向先行不锁。取消、抬手、离轨、第二指、后台、休息、resize、切关等丢弃试摆并恢复滚动。页面滚动取消旧手势、清旧轨道矩形、重新测量；rail generation拒绝晚到的旧测量。move/end/cancel均验证事件令牌，旧关复用同一触摸ID也不能污染新手势。
- 320/375/430标准/大字的尺寸状态有模拟覆盖；C4全部合法坐标的把手中心距均≥48px（320最小合法距74.4px），两槽端点不出轨。该数值核算不证明中文实际字宽、可见安全区、手势捕获或滚动体验；原生仍待父线逐项取证。
- 操作面板仍计预算；进入休息/准备失效/epoch失效、后台恢复、Canvas异常与重试、导航失败/重复或过期回调有模拟覆盖。共享真实runtime的准备和预算仍待父线集成验证，mock不冒称真实休息通过。

## 失败历史及修正

1. **WXML编译真实阻断**：父线回执称旧候选`npm run check`834项和本线旧15项模拟曾通过，但官方WCC在含`&amp;`/`&lt;`的mustache表达式处报`unexpected ; at pos14`。旧mock的`value()`自行解码实体，掩盖了真实错误。现模板使用WXML实际表达式，mock删除实体解码并在mustache中直接拒绝实体；官方WCC独立exit 0。834和旧15项不能冒充当前模板官方通过。
2. **半格吸附平局**：初次模拟的半格输入因浮点手指坐标稍偏，错误吸到下一格。现在仅手势距离比较用1e-9平局处理，选择靠起点的格；正式几何判定仍是精确离散坐标，不加入成功像素阈值。回归通过。
3. **oracle的JS负零断言**：初次把余数`-0`与`0`做strictEqual误报失败，已改成数学零比较；没有修改目录坐标或通关条件。
4. **旧测量测试边界**：初次测试把新关当前有效Canvas回调也当成旧回调，修正为只投递旧请求，并分别验当前重测恢复；没有靠拒绝当前回调让测试通过。
5. **滚动后坐标滞后**：自查发现页面滚动会使旧rail矩形过时；增加onPageScroll重新测量及独立rail generation，回归包括先滚页再横拖、拖动中实际滚动取消、晚到旧测量拒绝。
6. **触摸令牌缺口**：旧实现move/end只检查当前gesture.session、cancel未查事件token；若旧事件与新关复用touch ID，可能干扰新手势。现三者均查事件token，旧move/end/cancel不改变或取消新手势，回归通过。
7. **重复退出失败**：增加leaving状态校验，重复失败回调不会创建第二个预算时钟，后台过期失败不会使页面复活。
8. **迁移后初次类型检查**：缺少ignored生成依赖`family-publication.json`，继而出现共享文件隐式any诊断；通过标准`node scripts/family-content.mjs generate`生成后类型检查通过。没有修改父线runtime源码；最初诊断保留在`typecheck-initial-missing-publication.log`。

## 父线原生与独立审查待办

| 范围 | 剩余证据 |
| --- | --- |
| 入口/准备/包体 | 父线注册app/home/package-layout，验证真实共享准备、预算、clear epoch；完整集成check/正常分包闭包/两款累计容量 |
| 每关原生 | 六关各至少一次失败→原位恢复→完成，C6两种深度都走；不能以模拟轨迹替点击 |
| 320大字 | C4两把手、C2/C6槽按钮、长反馈、外侧目标名实际可读；主要控制布局不漂移，安全区无遮挡 |
| 滚动与取消 | 轨道纵滑能滚页，确认横拖后锁滚动，取消/后台/休息恢复；滚动后轨道坐标正确，拖动与按钮等价 |
| 故障 | Canvas节点/getContext/draw失败的真实降级和恢复；导航失败、旧回调、自然休息流程，真实休息不修改 |
| 独立代码/评分 | 父线提供明确base/head净差异、检查、真实失败史，另开独立Astra代码会话；修阻断后复评。当前没有代码PASS或96分 |
| 真人/内容 | 内容/权利/适龄具名审核、儿童理解/趣味/主动复玩、家庭观察仍未取得；来源只支持物理机制，不代签学习或趣味结论 |

原生分配建议：320×568标准C1/C2拖动和撤销；320大字C4双板、碰撞和长反馈；375×667标准C3灯方向及后台；375大字C5旋转/取消/关闭动效；430×932标准C6两灯/两种解；430大字选关、退出失败和Canvas降级。该表尚未执行，父线独占本机UI。

下一精确动作：父线读取最终manifest及本记录，只取本游戏独占文件，完成入口集成和原生风险路径，提交明确版本后开展独立Astra代码审查与20/20/20/15/15/10评分。本线按反馈持续修复复测，不能把首版实现当整项交付，也不自签96。


## shadow-impl-v2：首次代码审查三项P2修订（2026-10-23）

本节覆盖前文v1的当前状态描述；v1清单、回执和文档保存在 `artifacts/shadow-play-20261022/impl-v1-frozen/`。合同仍为已PASS的shadow-contract-v1，没有改变规则、坐标、目标或成功判定。

父线回执：集成head `aeedd1f66b0f9455abe0f60d3eb1d1d1e29f2a41`，原生输入哈希 `afe75030a4974ca686ed8f84e664803f3c6b078742316f328b28454b6735d3d0`，430标准六关失败→恢复→完成及C6两个深度已执行。该轮发现摘要空间顺序误导；不覆盖本轮新代码，也不证明多指/异常松手已原生通过。独立Astra会话 `01a16453-0058-78c0-8be4-3a8e1d89b84b` 首审3P2、无P1，当前仍待新提交复评，不能宣称代码PASS。

1. **空间摘要**：旧等分条按定义数组排列，C1/C4/C6与目标位置不符。现在按目标x中心、y中心、原序稳定排序，操作区下方以独立“目标检查”卡逐行列名称、状态、盏数。C5同x目标按上→下排列，不再暗示横向一一对应。Canvas和降级共用，仍为18/22字、48行高；删除重复底部明细。六关顺序单独断言，C6盏数按ID断言。
2. **第二指touchStart取消残影**：旧逻辑清_preview后直接return，未重绘，画面/读数残留试摆。现在touchStart先清手势并按正式状态重绘，活动手势被打断时显示原位取消反馈，再验证单指/对象/坐标。无有效手势的end也恢复正式画面；旧token依旧被拒绝。新增Canvas/降级两条回归，从x0预览x1、第二指经touchStart加入、再end，确认正式把手/幕面数据/目标/读数恢复、无提交和history。
3. **松手使用过期move坐标**：旧end只检y并提交缓存g.value，最后move30px→end33px跨中点仍落旧格，end横越界也可错误提交。move/end现在共用最终坐标吸附函数；end以changedTouches重算，横轨范围及离散范围拒绝越界，再通过原reducer全路径碰撞校验。保留半格平局靠起点、token、滚动失效和预览隔离。Canvas/降级均回归跨中点(.25→.5)、合法预览后横越界、纵向离轨及C4合法预览后松手碰撞；拒绝时正式状态/history不变。

本轮验证：定向25/25、TypeScript exit0、官方WCC/WCSC exit0；隔离JS21,895字节+静态13,525字节=35,420字节，小于96KiB。命令与证据见 `summary-verification.json`，文件绑定见新 `implementation-manifest.json`。本轮未重跑完整check，前文825/825仅属v1历史；父线须在新集成SHA执行适用完整检查与Astra复评。

剩余验收：父线复测新检查卡（尤其C1/C4/C5/C6、320大字、长反馈与滚动）、第二指touchStart取消及最终松手坐标异常路径，验证Canvas/降级。独立代码复评、其余原生风险场景、评分及真人证据仍未完成。本线未提交/推送，未操作UI，未改共享入口/runtime或配置。


## shadow-impl-v3：共享读取失败方案适配（2026-10-23）

依据父线共享读取方案 review.md 的限定PASS实现；共享P1仍需集成验证与独立代码复评。v2已集成60db4c8，原三P2代码关闭，本节不改变旧规则或伪造原生证据。v2清单及文档保留在impl-v2-frozen。

Page改用readFamilySnapshot判别结果；readState仅用于尺寸/字号展示。未知进入pending，取消试摆、释放Canvas、作废输入令牌，保留本关及各关正式状态、撤销历史和曾完成标记。准备、按钮、触摸提交及Canvas/轨道异步回调均检测最新可信结果；失败不能清准备标记或充当真实休息。真正epoch改变仍清游戏。pending可重试/退出；退出失败和读取失败同时显示，释放当前退出锁，不冒称保存成功。恢复到真实rest/prepare/play；恢复活动的第二次完整snapshot若失败继续pending，不拼接两次读取权限。只写失败时persisted=false明确提示，同进程玩法仍依据可信预算。

本轮33项定向规则/Page模拟通过；官方WCC exit0，WXSS未变复用v2编译证据。新增8项覆盖三种读取错误、冷启动未知与退出失败、活动和各关历史保留、真实休息恢复、活动二次读取失败、prepared/epoch变化、保存失败、touchEnd与晚到画布回调、准备helper自身读取失败。首次新增测试3项因未打开操作面板直接找撤销按钮失败；修正测试操作顺序，原始日志v3-tests-initial.log保留。

**依赖缺口**：本树family-runtime尚无readFamilySnapshot导出，真实TypeScript检查exit2（TS2305，v3-typecheck.log）；没有修改shared或伪造API导出。本轮mock bundle只验证Page合同，不能证明actual runtime或真实集成bundle通过；未执行完整check。父线提供依赖后须完成类型检查、共享实际故障回归及整体构建，再经独立代码复评。原生pending/重试/退出反馈与旧v2原生缺口、96评分和真人证据均未关闭。

冻结清单implementation-manifest.json与v3-verification.json只绑定本轮独占源码和已取得证据。无Git提交/推送、UI操作、配置或真实记录/预算操作。


### v3实际依赖补证与下一轮验收

父线已刷新本树共享依赖；未改写或回传覆盖共享文件。新增 `tests/family-shadow-play-runtime.test.mjs`，分别bundle实际family.ts与Page，在同一合成Map/时钟中通过唯一runtime连接；不使用真实设备记录。五项实际runtime回归覆盖冷启动失败零写入与真实休息保留、活动失败保留正式历史及3000→pending→恢复→5000毫秒预算、不覆盖invalid/conflict、写失败连续性与epoch清除、未知期间退出失败重试。与原有规则/mock合计38/38，日志v3-actual-tests.log。

影子Page及实际依赖闭包的TypeScript零诊断；全仓tsc仍exit2，16条诊断来自本树其他页面尚未处理Budget|null，不在本线权限内。日志分别v3-scoped-typecheck.log与v3-actual-typecheck.log。原缺失API诊断保留为历史，不再是当前阻断。实际正常分包构建为JS22,812+静态14,004=36,816字节，未重复打入主runtime，见v3-bundle.json。该证据不等于父线整体构建/native通过，也不替代共享runtime最终独立审查。

下轮明确短板与验收项：
- 父线提供最新共享修订后，本线可独立复核上述五个Map故障时间线、影子依赖闭包和包体；仅相关代码改变才重跑，不靠重复绿灯增加结论。
- 收到原生反馈后，独占范围内修复pending长提示、退出失败叠加提示及320大字布局；验收需父线真实操作截图/状态链，当前未取得，不凭源码断言中文实际可读。
- v2剩余原生异常触摸、v3真实pending→重试→rest/play/prepare及退出失败恢复仍待父线；代码可供独立Astra按精确新SHA复评。
- 六关难度递进、中文是否改变行动、可见因果、儿童理解与主动复玩属于未完成的体验证据；现规则证书只能证明可达与操作差异。未经Astra新方案PASS不改变玩法或自签96分。

本次冻结包含新增actual-runtime测试，共13个独占文件；旧v3仅mock清单保存在impl-v3-mock-only-frozen，不混为真实依赖通过。


## shadow-impl-v4：旧回调与纯观察预算边界修复

父线集成666dfc45f1404bdda1fa8e0b7730c6f843f4585b的独立探针指出：旧Canvas回调在验证session/epoch/generation前tick，令新会话writes7→8、used0→2000；20次move造成20次预算写。原失败投影保留v4-before-failure.json，不以此前38项通过掩盖遗漏。

修复：Canvas/轨道回调先检查可见性、epoch、session、generation，再通过readStateChecked只读验证；touchMove同样先验token和有效手势，再只读检查。读取失败仍进入pending、取消瞬态、保留正式状态；静态真实restUntil可阻止继续预览。正常timer、当前有效start/end及正式按钮仍用完整snapshot结算。touchEnd无有效手势先拒绝；时钟增加独立generation，旧排队timer不能影响新会话。直接tick发现epoch变化只清旧局并返回，不为旧事件创建新记录。hide/退出fail原有epoch/可见性/请求守卫保留，显式retry不复活隐藏页面。

42/42规则、Page模拟及实际runtime/合成Map回归通过。新增四项跨毫秒回归：clear后旧事件零写且无新记录；新会话active时旧Canvas/测量/输入不变预算；60move+10measure共70ms零预算写且正式状态不变，end结算70ms，timer再结算至1070ms；只读故障结算可信3000ms，隐藏retry零写，恢复不补算10000ms；旧timer/退出fail零写且当前timer结算正常。影子不存在requestAnimationFrame循环，20RAF不适用，未虚构RAF执行证据。

同步父线family.ts/family-runtime.ts仅作只读验证依赖，不列为交付文件。影子及真实依赖闭包类型零诊断；隔离正常分包37342字节（JS23338+静态14004），无重复runtime。WXML/WXSS未变，复用既有官方编译证据。本轮未执行全仓check，父线此前1165/1165仅证明旧head。当前精确文件见implementation-manifest.json，验证见v4-verification.json，待父线集成新SHA后原Astra复评及原生验收。

后续可独立项：仅在新共享依赖/明确缺陷证据到来后复核受影响时间线和独占局部修复；不重复无变化测试。父线依赖项：原生窄屏/大字、读取未知恢复、多指与最终松手位置、新head独立复评和固定量表96；真人理解/趣味/复玩仍缺证据。本次为修复里程碑，不是长期目标完成。


## quality-r6：批准的SH-1与SH-3实现

依据父线 `artifacts/gamehouse-quality-r5-astra-plan/review.md` 中SH-1、SH-3的APPROVE限定合同。SH-2仍DEFER，本轮未改scene、标签布局、规则、成功条件、目标几何或共享runtime。

SH-1：C2根据当前投影竖直范围区分高度不足与高度够但横向偏离；C5根据当前朝向区分应转板与应横向对齐。仍先报告实际失败目标；若只有窗失败，给留亮建议，不用遮牌话术。没有运行时搜索下一步解或报坐标。

SH-3：仅C6当前正式合格时，从实际两窗counts派生“现在各有1/2盏照到”和反向自愿邀请，保留中牌全暗要求。不增加首次状态、比较戳、新委托、成就、持久化或确认控件。试摆仍显示尚未放下，正式失败不显示成功比较邀请；曾完成仍按旧语义保留。z2↔z3/4、撤销、重摆按原逻辑。

本轮45/45定向测试首次通过，新增全148合法状态提示真实性（包含112初态可达）、四个错误轴反例及逆向、C6三个深度双向数据核对、真实Page正式/预览/曾完成/undo/reset分离。影子及实际依赖闭包类型零诊断。测试日志与冻结输入见artifacts/shadow-play-quality-r6/manifest.json；不重复全仓门禁，未变WXML/WXSS沿用官方编译证据。现有反馈min-height而无固定最大高度，三行比较可自然增长；这只是源码事实，不是320大字或降级原生可读性验收。

待父线：新head集成、独立代码复评、320大字长反馈/降级操作可达及必要其他宽度原生核验。六维96、儿童理解/趣味/主动复玩均无新增签收；长期目标未完成。


## quality-r7 SH-2批准修订实施

按父线gamehouse-quality-r7-astra-plan-r2/review.md的APPROVE白名单，仅C4中窗、C5下窗、C6左窗/右窗去掉中心“窗”字。presentation.shadowTargetGlyph是单一纯映射，scene及Page targetRects共用；所有宽度/字号一致。Canvas框仍绘制，glyph为空才跳过该目标文字与白描边；fallback原插值输出空字符串，不需改模板。其他牌/窗中心字、L/R字、任务、列表名称/状态/来源数及aria保留。

本轮未改WXML、WXSS、规则、目标几何/光学、布局高度、生命周期或shared；不实施原9目标外标行方案。精确显示/Page检查30/30首次通过，覆盖全部目标四项空字与其余保留、C4–6三种宽度/字号组合的Canvas框/光学坐标和L/R保留、真实Page降级及resize映射稳定。影子与实际依赖闭包TypeScript零诊断；未重复无变化全规则，WXML/WXSS官方证据按同字节复用。

父线通知内部阶段影子96已正式给出，批准报告亦明确此事实；该阶段分数不关闭SH-2 P3或完整原生/真人缺口。本次改后仍待精确代码复评及父线320大字C4/C5/C6、部分遮挡/明暗/光路、Canvas/降级和375/430代表画面取证。旧C11截图不替代改后证据。冻结清单及回执见artifacts/shadow-play-quality-r7/manifest.json与summary.md，长期目标未标完成。
