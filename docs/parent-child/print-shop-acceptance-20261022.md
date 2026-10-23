# 《小街印书铺》验收与证据账本

2026-10-22；合同 `print-shop-contract-v1`，研究模型 `print-shop-design-model-v1-p2-r1`，产品里程碑 `print-shop-implementation-r7-readonly-effects`，对应 [具体方案](print-shop-plan-20261022.md)。状态：**内容draft；独立方案已PASS；r5限定代码PASS保留；r6独立复评NOT PASS（PS-R6-01）；r7真实bundle/Map及空目录验证已通过，待父线精确新head复评；完整原生/评分/真人证据未完成**。基线 `69aba6623ae90f9683eb4f6d1b08660004f8693f`；工作树 `/Users/johnsig/github/one-day-lab-print-shop`，分支 `codex/print-shop-six-levels-20261022`，尚未提交。不授予分数、真人签收或发布资格。

## 当前回收：r7纯检查与CI输出自建（2026-10-23）

正式独立Astra回执为父线 `astra-code-review/r6/review.json`，base `60db4c872d8590adbd56e5ea381c3734fefe8a27` / head `666dfc45f1404bdda1fa8e0b7730c6f843f4585b`。结论NOT PASS，唯一新P2 PS-R6-01：正式局面不变的60次移动、10次测量、20帧动画分别写预算60/10/20次。它不是原生卡顿或数据丢失测量；缺陷是实际共享snapshot写入进入了预览/绘制路径。pending导航锁、未知保留六关、旧token、第二读失败、原r5时序在r6评审中仍获得限定通过。

本线只读阅读review/independent-results/independent.mjs/harness.mjs及共享恢复合同原文，先对比后按明确授权同步两个父线共享依赖，未改共享实现。精确验证依赖见 `dependency-snapshot-r7.json`，与独立报告SHA一致；父线仍不应从本树回收覆盖共享文件。

### 修复及前后证据

- 新跨毫秒用例在每次回调之间实际推进VM时钟，先4项失败：60move/10measure/20RAF仍写60/10/20次，旧tick/timer在clear后可创建记录，日志 `targeted-r7-before.log`；旧Page与三份非零计数JSON保留。
- 纯move/测量/Canvas初始化/绘制/布局定位/RAF/结果确认改为readStateChecked检查，先拒绝过期身份再读；同epoch prepared与静态未来restUntil均校验，读取失败保留正式状态并进入unavailable。当前正式start/end/按钮和周期timer仍完整snapshot结算。
- timer绑定clock generation/epoch；旧epoch的tick不再先sync后写。真实_visible不等于读取故障，retry不调用onShow；隐藏后的旧retry和旧clock不能复活或写入新可见会话。旧onHide和退出fail在读写预算前验证自身所有权，保留pending导航锁。
- 拆分副作用时发现恢复/关闭帮助等路径会少算首段，`activation-r7-before.log` 记录4项自查失败；控制器现在显式启动活动快照，完整重读失败仍停操作。最终验证休息到期、关闭帮助、切关、已有prepared冷进入、重开五条路径的首段1秒正常结算，渲染不再承担该职责。

最终真实共享bundle/Map检查100项全部通过（23规则/77 Page），主日志为 `clean-output-r7.log`。相同真实时钟推进下60move/10measure/20RAF均写0次，各自仍真实读取60/10/20次；正式局面与已存budget不变。合法松手累计61ms、当前timer累计1000ms；纯预览read故障的1/4/14/16秒时间线累计5000ms。新增旧clear/新active会话、隐藏重试、旧clock、静态休息和旧退出fail计数均零越权读写，原r5/r6恢复、时序、六关和对照保留。

### CI根因与真正空输出验证

父线提供GitHub Actions PR152/run39838147345日志，本线核对3处ENOENT：layout-model-r3.json及reveal-scroll-r5-b3/b6.json的父目录不存在。此修复计划和范围已明确授权，按gh-fix-ci处理已有日志，不重复要求批准；未操作Git或远端CI。

测试模块现在自行 `fs.mkdirSync(evidenceRoot,{recursive:true})`；默认仍输出到专属ignored artifacts，也支持 `PRINT_SHOP_TEST_OUTPUT_DIR` 指定独立输出根。布局、揭纸、高频计数及bundle路径全部使用该根，未跳过或削弱任何断言，不依赖既有目录。

实际通过Python tempfile在本线ignored artifacts下创建全新空根，确认其中不存在nested-output，然后以以下真实进程运行（具体绝对路径在 `clean-output-r7.json`）：

`PRINT_SHOP_TEST_OUTPUT_DIR=<全新空根>/nested-output node --experimental-strip-types --test tests/family-print-shop.test.ts tests/family-print-shop-page.test.mjs`

结果：100项通过、退出0；nested-output由测试自己创建，布局1份、揭纸2份、高频计数3份共6文件存在。0份源文件复制；不做git archive、不复制整树或配置、不删除旧artifacts。它证明本机空输出目录回归，不冒称Ubuntu远端CI已重跑。远端修复结果由父线接入/推送新head后确认。

### 工程与剩余关口

独占及真实导入闭包类型检查退出0；隔离包61,483字节≤98,304，209/501/501含空槽布局及5字形仍匹配。WXML/WXSS/scene/规则/SVG未变，官方WCC/WCSC按当前源SHA复用既有成功证据，未无意义重编译。打包脚本legacy producerRevision的解释继续保留，实际当前报告为 `implementation-evidence-r7.json`。

r7只改Page、Page测试和两份文档共4文件；完整18hash、精确变化、依赖和验证见 `implementation-review-receipt-r7.json`，回收说明见 `implementation-review-packet-r7.md`。旧r6及CI失败、初次只读拆分激活缺陷日志都保留。父线负责最终整合全仓、远端CI和同Astra精确新head复评；PS-R6-01未自行标关闭。原生六关、实际手势/长页翻页/窄屏大字与故障提示、固定六维96和真人关口仍不据测试数冒称完成。方案§15的独立审计与真实外部依赖继续有效，本版冻结后不暗改。

## 历史回收：r6共享读取未知与故障恢复（2026-10-23）

父线r5已集成于 `60db4c872d8590adbd56e5ea381c3734fefe8a27`；本线只读核对父线 `astra-code-review/r5/review.json`，结论为“PASS — bounded code re-review only”，揭纸滚动P2代码级关闭、r4 B5文案接受、原三P2维持关闭；未给原生或96。新共享P1 PB-CODE-02按父线独立PASS方案实施，方案文件 `artifacts/packing-box-20261023/shared-read-failure-plan/review.md`；Page适配不是共享P1整体关闭证据。

### 改动和许可边界

- Page按单一 `readFamilySnapshot(active)` 的ok/epoch/state/budget/persisted判定本次许可；完全移除 `readState` 的Page使用，不在一次成功后再用childBudget默认预算拼接许可。childBudget仅hide/exit结算，null可忽略。
- 未知read/invalid/conflict进入unavailable，停正式动作和Canvas/RAF/迟到滚动，取消选择拖影；保留当前版面、pending/已印纸、参考、交付书架与六关内存。未知不当未准备或真实休息；真正clearEpoch改变仍作废旧进度。
- 读取失败与未保存分别显示。未知有重试/退出；读取恢复按真实prepared与真实预算回prepare/play/rest。只写失败但read可信可继续，提示未保存且仍遵守真实限制。导航失败notice在unavailable仍可见。
- prepare、action、level及点按/拖动在可信读后校验令牌；若快照导致字号重排/新session，旧输入停止提交。Canvas测量、r5布局确认/工作面定位/每帧/结果确认读取可信状态并复核旧守卫，保持420ms翻页先可见后反馈，无新定时器。
- 当前只改Page、WXML、Page测试与两份专用文档；纯规则、所有mask/SVG、scene几何、r4文案与打包脚本均维持r5指纹。共享文件是父线只读依赖，不包含在回传18文件清单中。

### 真实运行时验证及失败历史

依赖未到时执行过 `PRINT_SHOP_SNAPSHOT_CONTRACT_MOCK=1` 的合约模拟，日志带明确shim标签，仅用于准备Page故障分支，不当实际共享集成证据。父线依赖到位后，最终命令不设该变量，harness要求真实readFamilySnapshot导出并只观察转调，不替换实际API结果；真实family-runtime/family.ts与Page均被实际捆绑、在隔离VM/Map运行，不访问设备存储。

r5 Page接新真实共享API时，冷/热两项均因null.restUntil解引用失败（0/2、退出1），保留 `actual-r6-before.log` 与 `page-r5-before-r6.js`、`play-r6-before.ts`。自查另复现可信重读触发大字重排后旧输入继续提交（`context-r6-before.log`），已增加读后token校验；独占类型检查首轮默认参数this上下文报错，改为函数体内读取，保留 `typecheck-r6-before-fix.log`。

最终实际检查：

- `node --experimental-strip-types --test tests/family-print-shop.test.ts tests/family-print-shop-page.test.mjs`：87/87、退出0（23规则/64 Page），`targeted-r6.log`；没有合约shim变量或mock标签。包含原六关、r5全套时序与新读取故障。
- Map故障覆盖冷/热read抛错、读写双故障、恢复read但write仍失败、全部恢复、第二次读取失败、prepare helper失败、invalid、真实冲突、旧token、大字重排、全部六关状态、Canvas晚到测量和四个揭纸异步阶段。未知期间检查零写入尝试，不只比较写后值。
- 实际共享预算时间线：1秒开始，4秒首次读失败，14秒重试仍失败/恢复前没有补算；恢复后used=3000ms，16秒hide结算used=5000ms。最新large/limit/favorites/合成story保留。读失败不会覆盖记录或重设实际休息；真实休息恢复截止时间不延长，期满原盖纸状态继续。
- `node_modules/.bin/tsc --noEmit --project artifacts/print-shop-20261022/tsconfig-r6.json`：退出0，无诊断；覆盖独占Page、规则/规则测试和真实共享导入闭包，不冒称全部旧消费方已迁移或仓库完整check通过。
- 官方WCC仅编译当前源WXML：退出0、stderr空；WCSC按WXSS未变精确源hash复用此前成功记录，`official-compile-r6.json`。新未知/重试分支经过官方模板编译。
- 隔离打包退出0，60,452字节≤98,304；209/501/501含空槽布局和5字形检查保持通过，实际桥接共享运行时且无分包复制。`implementation-evidence-r6.json` 明示未改脚本的legacy producerRevision及实际当前源指纹，不把旧r3标签当r3代码。

实际共享依赖的SHA在 `dependency-snapshot-r6.json`；本线核对测试/打包前后未漂移。它是父线提供快照的证据，父线后续收紧幂等贴纸、missing null、trial无变化及限额结算的最终核心仍须统一重测，不能沿用本次hash代替更新后的整合结果。

### 交付与后续

r6完整18hash与相对r5的5文件变化见 `implementation-review-receipt-r6.json`，回收包见 `implementation-review-packet-r6.md`。本线未改共享、Git、UI、配置或真实记录/休息。r5代码PASS与C5/r2六关/自然休息证据保留原修订，不证明r6未知状态的原生布局、读故障恢复或最终P1关闭；仍须父线精确新head的全消费方检查、独立Astra复评和原生验证。

下一步可独立推进与真实外部依赖已分列方案§15：可先只读做六关中文→动作/反例核对、状态与文案/窄屏结构风险审计，并在新具体失败或依赖变化后做精准验证；保持绿状态时不重复无变化检查。原生UI、累计主包预算、Git集成、共享P1整体与独立96评分/真人证据由父线/外部执行。采用冻结六维100分量尺，本线不自评96、换标准或以冻结清单结案。

## 历史回收：r5揭纸先可见、后定位结果（2026-10-23）

正式独立Astra回执为父线 `artifacts/print-shop-20261022/astra-code-review/r3/review.json`，base `2fb50700561d46a652692b7233c85dae8462edc2` / head `cb4ad60f9d748fcf73b5d9140ac400a5c9d3aed7`。原多指、旧取消、左翻几何三P2的代码缺陷已关闭；r3整体仍NOT PASS，新增 `r3-P2-scroll-hides-reveal`：揭纸立即启动420ms RAF和160ms结果滚动，印面约189ms出现时画布可能已滚出视野。报告来自源码/实际Page调度，未操作r3原生UI。

本线在r4不改实现的前提下先增加B3/B6调度用例：两个均失败、退出1，保留 `targeted-r5-before.log`、原Page `play-r5-before.ts` 与指纹/命令 `reproduction-r5.json`。随后只改Page的揭纸调度、对应Page测试及两份文档；r4的规则源和文案、全部mask、scene几何、WXML/WXSS、字形资源、规则测试和打包脚本不改。

当前行为：

- 揭纸仍立即原子提交印迹，先等视图更新确认，再零时长定位 `#printWork`；定位成功后才调度首个RAF。没有在滚动期间播放关键翻页。
- RAF在0/160/189/303/361/419ms均不请求结果滚动，420ms终帧画完、视图确认后才请求 `#printResult`。完成后的RAF再次到达也不重画或重滚。
- 前置布局确认/定位回调、动画帧、结果视图确认均拒绝已失效epoch、session、draw generation、隐藏/离开、工具/只读/非play状态；定位阶段还核对Canvas身份。未引入新定时器。
- 减动效/无Canvas直接显示终态并定位反馈；工作面定位失败则跳过动画，Canvas绘制失败降级同一张印迹并显示反馈。不会撤回纸页、再添印层或依赖动画完成来交付。普通tick不抢滚。

最终适用检查：

- `node --experimental-strip-types --test tests/family-print-shop.test.ts tests/family-print-shop-page.test.mjs`：71/71、退出0；23项规则与48项Page/模板/调度/恢复检查，`targeted-r5.log`。
- 除原B3/B6失败触发，新增视图确认/定位成功/420ms终帧顺序检查；布局、定位、RAF、结果确认4阶段各跨后台、resize、工具、换关、清epoch、换纸、休息、同session重绘8种变化，共32个迟到回调场景。真实调用被手动推进，不只是检查函数名存在。
- `node_modules/.bin/tsc --noEmit`：退出0、无诊断，`typecheck-r5.log`。
- 隔离打包脚本退出0，58,382字节≤98,304；B3/B4/B6含空槽布局209/501/501仍无缺字命中，5字形匹配。现有脚本的硬编码revision仍为r3，本轮不为标签改冻结脚本；`implementation-evidence-r5.json` 明示producerRevision并记录实际当前源SHA，不能据旧标签误认打包旧代码。
- WXML/WXSS与r3成功官方编译源指纹完全一致，复用WCC/WCSC均0记录，未无意义重编译；追溯见 `official-compile-reuse-r5.json`。r4回执、r3工程/失败/原生历史均保留。

`reveal-scroll-r5-b3.json` 与 `reveal-scroll-r5-b6.json` 是实际捆绑Page模拟的逐帧/滚动事件顺序，不是原生截图或可见性测量。父线需将r4+r5统一接入精确新head、跑整合门禁，再交原Astra会话复评；原生必须观察整个左翻/平移/阅读过程和随后结果，覆盖动效开/关、Canvas降级、窄屏大字、真实手势及恢复。C5/r2六关/两次自然休息证据保留，不能冒用为r5调度/UI证明。内部96和真人关口未完成。

完整18hash与相对r4的4文件变化见 `implementation-review-receipt-r5.json`，回收说明见 `implementation-review-packet-r5.md`。本轮未提交/推送、操作UI、改共享文件/配置或真实休息记录；本包冻结后仅接明确新反馈解冻。

## 历史回收：r4仅澄清B5重叠文案（2026-10-23）

父线明确转交独立Astra对C5/r2的B5截图反馈：花瓣紧邻黑框内边，旧“别碰黑边”可能被理解成必须留缝。仅解冻 `packages/family/print-shop.ts` 的两处目标/失败字符串与两份对应文档；其他r3源文件及测试文件保持冻结。新目标：“同一张纸：红花在黑框里，不要印到黑框上。”新失败反馈：“红花印到黑框上，或印出框外了。调整红花定位，换新纸重新套印。”允许相邻，禁止像素重叠，不改获批方案或判定。

适用检查：

- 两处新文案反向替回旧文案后，完整规则源文件SHA256精确匹配r3；不是仅凭肉眼宣称掩码、偏移、纸层、状态和判定不变。记录为 `source-equivalence-r4.json`。
- `node --experimental-strip-types --test tests/family-print-shop.test.ts`：23/23，退出0，日志 `targeted-r4.log`。
- 额外直接调用产品规则核对九个位置×黑先/红先共18种结果：2种居中均无红黑重叠且确有四邻接像素，允许交付；16种错位均有实际重叠并拒绝，反馈为新文案。记录为 `b5-copy-check-r4.json`。这是规则模拟，不是新增原生证据。
- 本轮没有修改模板、WXSS、Page、绘制场景、字形资源或测试；源文件指纹继续匹配r3。不重复运行不受字符串替换影响的官方编译、类型和完整工程检查，不将r3结果冒充r4全套集成结果。父线接入精确新head后统一复评。

原生证据更新（父线产出、本线只读核对）：`c5-print-observation.json` 的C5/r2、375×667普通字号记录B1–B6各完成一轮；B5黑先红后、B6家→山均交付，书架两份已交；两次自然休息后状态保留，`restChanged:false`，正常退出。该记录不证明r3/r4界面、拖动或修正后的动效；反顺序B5/B6、错定位、320/430及大字、真实手势/失败恢复仍待适用原生检查，`humanEvidence:false`。此前r3章节中“B1未证明”的表述保留为当时证据历史，不作为当前C5/r2结论。

父线已转达接收r3全部18hash、946项完整检查通过、官方编译进行中；这些不是本线重跑，也不自动关闭独立Astra三项P2。r4回收清单为 `implementation-review-receipt-r4.json`，包说明为 `implementation-review-packet-r4.md`；仅3文件变化，其他15文件相对r3未变。按新清单冻结后等明确新反馈再解冻，不结案、不授予96或真人签收。

## 历史回收：r3触摸、揭纸与反馈布局（2026-10-23）

父线已将r2集成于 `2fb50700561d46a652692b7233c85dae8462edc2` 并同步C5，报告884/884、WCC14/WCSC15全0；这是父线转达的历史集成证据，不是r3整合结果。首次Astra代码审查会话 `01a16481-fca4-7081-ad7e-b301882569c9` 正式NOT PASS，精确base `aeedd1f66b0f9455abe0f60d3eb1d1d1e29f2a41` / head同上。正式review.json、touch-results与独立脚本均归父线；本线只读review.json、核对复现，不覆盖。

| 反馈/发现 | 本线r3修正 | 当前证据边界 |
| --- | --- | --- |
| 多指结束仍提交 | end要求剩余触点为0且结束者为唯一原指；取消后抑制合成点击，迟到松手重置抑制窗口 | VM复现控件外第二指、已有墨字块、同时结束、第二start/move、cancel、迟到最后松手；无原生手势证明 |
| 旧touchCancel清新拖影 | start/move/end/cancel先拒绝旧token；cancel核对当前手势与取消者 | resize后四类旧事件均不得改新拖影/正式状态；新手势仍能落在最终槽 |
| 右侧缩放冒充左翻 | 有符号左铰链翻转，先背后面，完全向左展开后固定尺寸平移，再到阅读尺寸 | 4类版×3尺寸×12关键进度，记录真实drawPrint仿射绘制并查左右/上下边界；旧RAF跨切关/后台/resize/减动效不绘制、不回写 |
| C5 375初图反馈第二行被固定栏截住 | 开版/覆纸短反馈放台面上沿；揭纸结果与交页/换纸/续套在印面下沿、材料之前；按实际windowHeight收紧图版 | 已view_image实看父线C5初图；新布局无原生截图，不声称遮挡已在设备上消失 |
| 凸面层次与阶段含义 | 未上墨原mask内部压边；“印版→纸背↶印面”用字重/底色；覆纸说明沿左边翻开 | 压边不进入纸页与上墨覆盖；原鸟9×9和全部规则文件指纹不变；触点/字形实际可辨性待原生 |

先在r2上执行新增触摸回归，25项中16通过、9失败，退出1，保留 `targeted-r3-before.log` 与源/测试指纹 `reproduction-r3.json`。r2原始WCC失败史及各版回执保持不变。增加布局测试时曾把已禁用字槽当作可点击控件，修正为模板顺序检查与当前可用按钮检查；关键帧检查促使阅读阶段明确拆为“固定尺寸平移→居中展开”，不能将单纯向右展开算作平移。

当前最终检查：

- `node --experimental-strip-types --test tests/family-print-shop.test.ts tests/family-print-shop-page.test.mjs`：56/56，退出0；规则23项、Page/模板/触摸/恢复33项，日志 `targeted-r3.log`。
- `node_modules/.bin/tsc --noEmit`：退出0、无诊断；未运行会生成共享文件的npm脚本。
- 父线指定官方WCC/WCSC只传本线源WXML/WXSS：均退出0、stderr为0字节；命令与源SHA在 `official-compile-r3.json`，生成代码只保存在本线ignored artifacts。
- `node --experimental-strip-types scripts/print-shop-design-check.mjs`：退出0；B3/B4/B6分别209/501/501含空槽布局，缺字命中0；5字形资源匹配；隔离分包57,266字节≤98,304，不证明父线注册分包或主包增量。
- 本轮没有提交、推送、改共享文件、读写AppID配置、操作UI或改变真实预算/休息。父线负责r3全套集成预检与同Astra复评。

`layout-model-r3.json` 仅记录504px模拟窗口下的模型：320/375/430普通字号对应台面288×132、343×154、398×154，大字对应288×114、343×114、398×114。这些不是原生文字换行、可见性或触点测量。上墨/覆纸滚向 `#printWork`，揭纸（包括失败反馈）/交付滚向 `#printResult`，换纸/续套回工作面；tick不抢滚。

C5真实证据保持冻结：父线转达B1空白试印失败反馈已观察；换纸后上墨/覆纸/揭纸期间遇到家庭真实休息，B1成功未被证明；本线没有更改休息记录。待父线复验六关、B5两色顺序/B6两页顺序、窄屏大字、旧事件与真实拖动、减动效/回前后台/画布失败恢复。内部96、真人内容/权利/适龄及家庭体验仍未完成，不因本线绿测试而关闭。

精确18文件清单与相对r2变化见 `implementation-review-receipt-r3.json`，回收包见 `implementation-review-packet-r3.md`。本线收到明确新反馈后才能解冻r3对应文件；持续目标保持active，当前不结案。

## 历史限定修复：r2官方模板编译（2026-10-23）

父线集成三款游戏后报告878/878检查通过，但官方WCC在印书铺第28行退出2：`Bad attr wx:else: wx:if not found`。本线使用父线指定的官方WCC、仅传本线源WXML，实际复现同一报错，输出保存在 `wcc-r1-before.stdout/stderr`。r1的840项、本线模拟解析器和父线的878项均不能证明官方模板能编译；878是父线转达结果，本线未冒称重跑。

根因：同一view同时声明 `wx:else` 与 `wx:for`，官方for优先处理后else不再邻接if。现用不生成布局节点的 `block wx:else` 包含 `view wx:for`。整份模板没有其他else/elif与for同节点结构，纸背/印迹条件与全部产品规则不变。

模拟reader新增解析期约束：拒绝else/elif与for同节点，拒绝条件分支失去相邻if/elif、重复else；新增原始坏例和合法else容器例。它仍只是范围明确的结构检查，不代替官方编译器。

| 受影响检查 | 实际结果 |
| --- | --- |
| 官方 `.../wcc-exec/wcc miniprogram/src/subpackages/print-shop/play/play.wxml` | exit0，stdout 61,314字节、stderr 0；产物只存 `artifacts/print-shop-20261022/wcc-r2.stdout` |
| 官方 `.../wcc-exec/wcsc miniprogram/src/subpackages/print-shop/play/play.wxss` | exit0，stdout 7,505字节、stderr 0；产物只存同目录 `wcsc-r2.stdout` |
| 两份print-shop定向测试 | exit0，36/36（规则21＋Page/模板15）；`targeted-r2.log` |
| 专用设计检查/隔离打包 | exit0；分包54,223/98,304字节；`design-check-r2.log`、`implementation-evidence.json` |

工具目录是 `/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/`；编译只传自身WXML/WXSS，没有读取项目配置或操作本机UI。`official-compile-r2.json`记录命令、退出码和源文件指纹。未扩大为完整check重跑；本次变动限模板结构、模拟reader和版本/证据记录，实际受影响的35原测试与新增1项已执行。规则、Page控制器、绘制器和WXSS相对r1指纹未变。

新18文件清单及相对r1变化见 `implementation-review-receipt-r2.json`。r1回执和所有失败日志保留。下一步父线按新manifest回收，重新执行其整体验证/同步preflight；当前父线C4未包含print、尚未提供新版验收（父线转达）。本线不自行认定原生或代码/96通过。

## r1产品证据（保留历史）



方案PASS由父线转达：独立Astra会话 `01a163f8-6564-7283-8b64-8c2c0fe09124`，复评turn `01a16406-68f3-78f1-831a-a646de3122ab`；唯一P2关闭。实施前核对迁移的历史研究receipt SHA256为 `b6d36a8a52c2f117a6d69a75fc936458cc89581740b9062fc5f0692ced4bf476`，与父线回执一致。历史研究receipt不改写，以下工程记录另存专属artifacts。

| 检查/命令 | 实际结果 | 范围/限制 |
| --- | --- | --- |
| `node --experimental-strip-types --test tests/family-print-shop.test.ts tests/family-print-shop-page.test.mjs` | 35项：21规则/几何＋14实际打包Page/WXML模拟测试；定向日志 `targeted-r1.log` | 后续底栏/工作面滚动和短原因改动亦已纳入最终完整check；不是原生截图/触点证据 |
| `npm run check` | 最终 `check-r3.log`，退出0；内容检查、tsc、840测试全部通过、build成功 | 只在本隔离树；共享app/home尚未接印书铺，不等于已注册分包集成 |
| `node --experimental-strip-types scripts/print-shop-design-check.mjs` | 退出0；产品含空槽布局B3=209、B4/B6各501，缺字误接收0；五个SVG逐格匹配原创凸面 | 不依赖ignored研究JSON，使用Git内冻结合同见证 |
| 独立分包打包 | 产品JS闭包＋WXML/WXSS/JSON＋五SVG共54,196字节，≤98,304字节实验目标；未复制主runtime | `implementation-evidence.json`记录逐文件字节与源码SHA256；不是累计集成/主包增量证明 |
| 本树常规build预算 | main=1,444,615，road=43,792，theatre=55,871，paper-fox=64,114，总1,608,392字节 | 均在既有预算内；未注册印书铺时资源被普通build归入main，不能拿这个报告冒称新分包归属正确；父线接线后重算 |
| 获批见证产品重放 | 六关14条逐步状态、最终像素和已交页与冻结合同相符；B2倒置、B3错序、B4单字、B5错位/两种顺序、B6两种先后与首张不变 | 规则测试及WXML按钮驱动模拟，不证明真实首次30秒或乐趣 |
| Page与恢复 | 实际编译产物调用共享runtime；六配置各走六关，降级仍可完成；pending后台/resize/工具/绘制失败保留；旧token、重复揭纸、epoch、冷Page、退出失败/旧fail、预算休息边界、晚到测量、点槽/拖动/取消/纵滚检查通过 | wx/Canvas/时钟在VM中模拟，真实休息与本机记录未被改动 |
| 当前/历史分账 | 当前是否符合、尚未交付/重复页、已交页架分别显示；只读页不可编辑；新纸保留字版和历史页 | UI行为已模拟，真实小屏层级和视觉理解待原生/家庭验证 |
| 官方WXML/WXSS编译、三视口原生、独立代码/96评分 | 尚未执行 | 父线独占本机UI、接线和新独立Astra首次代码审查；不能用mock代替 |

### 已观察失败与自查修复

- 最初直接tsc未先生成既有 `family-publication.json`，导致共享模块缺失与连带隐式any；按现有 `family-content.mjs generate` 生成，未手改内容。新增Page的getWindowInfo缺旧版声明，已按现有road做本地可选API类型适配。
- 第一份完整check `check-r1.log` 退出2：冻结见证声明将level写成number，不能传给PrintLevel。声明改为实际PrintLevel后，`check-r2.log` 与最终 `check-r3.log` 均退出0；失败日志保留。
- 自查发现异步Canvas query若绑定普通动作session会在快速上墨后丢弃有效初始化。改以Canvas generation/epoch/visible/view守卫，仍拒绝切关/退出的旧回调；新增延迟query跨普通动作、跨hide的定向检查。
- 自查发现三动作详细原因会在22px模式形成很高文字列，且排字后需找回印面。改为短原因、唯一固定底栏，动作后滚到工作面；只读查看显示其专属说明。最终check针对这些改动重新执行。原生效果尚待证据。

### 文件归属与父线接线

本线仅创建/修改规则1份、print-shop分包5份Page/scene文件与5张原创SVG、专用检查脚本1份、专用测试/冻结见证/声明4份、两份专用文档与ignored artifacts。共享family.ts/family-runtime.ts是父线已有依赖快照；本线未修改、提交它们，未改共享app.json/home/包布局，未读取/hash/复制或写任何AppID配置，未commit/push/PR/切分支/改sparse，也未操作本机UI。

接线入口 `/subpackages/print-shop/play/play`；正常分包root `subpackages/print-shop`，page `play/play`。消费 `printShopPrepared()/preparePrintShop(epoch)`，不需新增持久字段。父线集成源文件后应统一build，确保runtime只来自主facade，再做累计预算与实际原生；不要把专属artifacts或测试fixture打入产品包。

本线下一动作是在父线回收净差异、原生和首次独立Astra代码反馈后，继续修复受影响文件并重测；不自行签96或真人通过。


## 方案阶段证据（保留历史）

| 检查 | 当前结果 | 可说明与不能说明的范围 |
| --- | --- | --- |
| 六关动作见证 | 14条设计模拟轨迹及24次交付成功/拒绝预期完成断言；包括六关可解、无墨、错朝向、半转、错序、换字、错定位、双页两种顺序、重复交付、已覆纸取消手势、快照 | 仅纯有限模型，不是Page实现/点击/原生运行 |
| 鸟纹有限朝向 | 2版×2转向=4，恰1符合右嘴下脚目标 | 逐格；排除180°倒鸟蒙混；不证明儿童看得懂鸟纹 |
| 九定位点 | 9点恰1精确套准，其余8点均有红像素碰框或越框 | 不是手指精度或触点尺寸证据 |
| 字版完整排列 | B3 24布局中H=1；B4/B6各120布局中H=1、S=1 | 该行计满槽布局；另枚举含空槽B3=209、B4/B6各501种，缺字均不命中；仍不是所有phase/纸页/异步状态穷举 |
| 反字几何 | 五字逐格反射复原；“鸟/家”非对称；只倒ID不镜像字形被拒绝 | 独立按纸面坐标查询接触凸面的oracle核对，不靠Canvas截图或字符串 |
| 非法状态动作 | 80个断言；covered不可改版、重复揭纸无效、非法定位/库存/占用槽拒绝 | 未覆盖真实异步事件、wx API、系统预算 |
| P2同版重选 | L/R×两朝向×有墨/无墨共8种组合，重选及再次重选均保持同一状态对象；完整状态、已交页和随后实际压印像素保持；原始“R转半圈→墨→重选R”另行复核 | 修订后的研究模型断言；不是独立复评PASS或产品证据 |
| 旧页不变 | B4样页与B6首张快照在换字、印第二张后完全保持 | 模拟对象深复制；尚无Page setData/Canvas实证 |
| 字形目视 | 本地规则图中检查五个正字/反字、两鸟与套色对照 | 仅设计者观察，不是小程序截图或真人可读性签收 |
| 来源 | V&A凸版、Met工序/定位、National Gallery Singapore独立字块重排正文已读 | 引用范围见方案；不支持木活字非遗复原、适龄、趣味或学习成效 |
| STOP | UNESCO木活字维持STOP；雕版入口本轮出现人机校验后STOP | 无绕路，未取第三方资产 |

复现：在明确workdir运行 `node artifacts/print-shop-20261022/design-model.mjs`。输出仅写ignored专属目录。`design-witnesses.json`保存动作、每步摘要及最终像素/页副本；`mask-proof.svg/png`为原创几何图。模型不导入产品代码；未来产品不能直接复用模型通过结论，而应以实际规则做同类证书重放并用独立接触oracle交叉检查。

## 首次独立方案审查P2修复

父线转达评审会话 `01a163f8-6564-7283-8b64-8c2c0fe09124`、turn `01a163f8-68eb-7870-ab07-59b3843229cb`：v1未PASS，仅同版重选P2待修复复评，其余机制不需重做。实际重现旧模型：B2初态→转半圈→上墨→重选当前R，rotation从1变0、ink从true变false。修前记录为 `artifacts/print-shop-20261022/p2-before-fix.json`。

根因是plate分支把“当前版且未旋转”才视为无操作；当前版已旋转时落入换版逻辑，清旋转/墨。修订仅将同版判断改为不依赖旋转的返回原状态；实际换不同版仍重置旋转并清墨。合同原本要求幂等，当前文案明确保留朝向、墨和全部纸页，玩法未改变。

新增8种检查均从合法动作创建状态，先交一张鸟页并换新纸，再建立所需版/朝向/墨状态。对同版重选及再次重选检查对象身份和完整快照；继续覆纸、揭纸，与未重选的对照轨迹逐像素比较，并确认之前已交的页保持。原始空纸触发另行验证保持rotation=1、ink=true。原有14轨迹、24次交付预期、80项非法动作检查及几何枚举全部重新执行，命令退出0。该修订随后已由上方正式复评关闭；本段保存当时研究修复过程，方案PASS不替代产品验收。

## 验证合同与剩余父线验收

| 类别 | 必要场景与观察 | 责任/证据 |
| --- | --- | --- |
| 规则/库存 | 全六关证书、B6两种顺序、完整字槽/定位枚举；空槽/非法ID/出界；盘中+版上每种恰1；上墨后改版需重墨 | 本线定向测试；记录源码版本及命令退出状态 |
| 接触/纸页 | 无墨真空白、凹面留白、字形反射、第二次套印不翻旧层；无墨套色/同版两遍失败；精确合色判定；旧页深复制 | 真实规则测试与独立oracle；不能用目标图来造印迹 |
| 生命周期 | 快速双tap/旧token覆纸揭纸交付；covered后台/休息/resize/工具/Canvas失败后pending仍在；切关保留隔离；epoch/冷启动清局 | Page mock先覆盖；父线原生按受影响路径确认 |
| 准备接口 | 独立printShopPrepared/preparePrintShop；未准备、准备失效、真实休息时不放行；不借road状态 | 父线提供接口，本线消费；无接口时不伪造确认 |
| 退出/恢复 | 请求冻结，失败只恢复对应epoch/session，库存/纸不掉；再次退出可用；旧fail无副作用 | Page测试＋父线实际失败注入范围内证据 |
| Canvas降级 | 初始化与中途绘制失败，原生等价按钮和真实掩码可见；可完成六关与两页；主动重试不重置局 | 本线mock；父线原生截图/点击，不称mock原生 |
| 交互 | 选字/放槽/取回、拖动等价、不吞滚动、取消/多指、转半圈、九定位、两版顺序、换新纸与重玩区分 | 每个路径记录前态/动作/后态及恢复 |
| 视觉 | 320×568、375×667、430×932标准/大字；正文18/22、触点≥48、字槽≥64；中文垂直对齐、安全区、长任务、无裁切、状态不遮控件 | 父线独占cua_repl；记录实际windowHeight、路径、截图，禁止只按CSS算式通过 |
| 包体/共享回归 | 项目完整check，主/单≤1.5MiB、总≤4MiB；本包≤96KiB和主增量≤4KiB实验目标，旧游戏/入口/记录不回归 | 父线统一运行/集成；检查配置禁区，不能使用会读取AppID的脚本 |
| 独立代码评审 | 精确base/head、实际净diff、原生证据与失败历史；阻断修复后同会话复评 | 父线另建独立Astra代码会话；当前无审查回执 |

实际执行命令与结果见当前产品证据。完整check中的既有生成脚本仅按既有内容生成；所有可见Git变更除父线依赖快照/目标副本外仍仅本线专属文件。没有读取任何AppID配置。

## 原生分配与交付准则（待父线执行）

三视口×标准/大字共6配置均检查首屏B1、四槽字版、B5九定位、B6两页架及滚动/安全区。完整六关逐关完成至少一轮，B6家先/山先都完成，B5黑先/红先都完成。可在配置间分配完整流程，但每个视口均须覆盖最拥挤的大字控制状态，失败修复后重验影响面。

必须至少实操一次：无墨恢复、错鸟和倒鸟、B3错序、B4局部替换且样张不变、B5越框后新纸复印、B6重复页拒绝且首张不变；静音/关闭动效；covered后台回来；取消未提交拖动；切关返回；休息守卫（不改真实休息）；退出失败恢复；Canvas失败等价操作。任一未取得则列为未验证，不用模拟代替。

硬阻断：无解/库存复制、错页能交、字形仅倒字符串、改版改变旧纸、重复事件添纸、降级不能完成、恢复丢状态、关键操作被裁/小于48、需要网络权限，或越出授权文件与资源边界。评分不能抵消。独立Astra分数另记，未评分不写96。

## 非工程签收与剩余风险

- 尚无真人来源/内容、权利、适龄签收；没有儿童/家庭理解、乐趣或主动复玩观察。不得由代理代签。全部保持draft，不发布。
- 15×15原创简体字形尤其“家/鸟”的小屏辨识、纸背到印面的方向理解和B5从活字切换到套版的成本，必须在原生和家庭观察中核实。若两组家庭同点需额外解释，优先修共同阻断；当前没有这类观察结果。
- 本有限模型采用完美着墨/接触、无晕墨/干燥/材质差异，九定位点与纸张翻转是教学装置，不是历史完整复原。
- 规则/Page检查支持本次有限功能正确性，不证明产品没有遗漏或真实童趣。共享准备接口已提供并在模拟中调用，原生、代码PASS、96评分及最终接线仍待父线完成。

下一精确动作：父线按 `implementation-evidence.json` 的独占源码指纹回收文件，统一接线和本机原生，再用精确提交base/head做新独立Astra首次代码审查/评分。本线保留当前工作树和全部失败证据，收到具体问题后继续修复复测。

## quality-r6 差异验收（2026-10-23）

本节补充并更新此前“下一精确动作”：父线回收本批 `artifacts/print-shop-quality-r6/manifest.json` 所列独占文件与实际测试回执，再完成受影响原生、集成及独立 Astra 代码复评。本线没有执行这些父线关口，也不以旧 PASS 代替新改动复评。

- B5 空白首层→揭纸→续套，直接点“换新纸”，不再要求额外覆纸/揭纸。有墨首层同样可换；只显示一个换纸入口，固定底栏不加按钮。精确清 sheet/pending/ink，保留 plate/rotation/offset/slots/reference/accepted；已有已交红花快照须逐字段不变。
- B5 covered 的合成 new 请求拒绝；只读、工具、隐藏页、休息、读取未知及旧 token 不得提交。读取/显示恢复继续沿用现有时序；续套时换版不能反改第一层。
- B2 左/右版×未转/半转四种纸面，嘴向/脚向文字分别与实际像素方向一致，只有左版未转的印面合格。无墨不冒称有鸟；改版或半转不改变已印快照。两种倒鸟不能再给同一个不区分嘴向的诊断。
- B6 家先/山先、重复交付拒绝、重复试印、换纸、齐套和只读书架/旧样页：剩余页来自 accepted；已有页不被覆盖，不加交付计数，齐套不再说还需另一页。结果区同一进度只出现一次，不提前将试印当已交。
- 复用六关证书、双色双顺序、旧 token、420ms 揭纸和旧回调等既有本款逆向回归。当前本款精确执行命令及退出码记录在本批 manifest；未重跑全仓门禁。

320大字的合成 Page、实际 WXML 展开和布局约束仅证明本模型中的入口与反馈预算；不证明原生字体、排版或点击。父线必须原生验证：B5 空白/有墨续套的新入口（Canvas 与降级）、B2 两种倒鸟最长反馈、B6 两种首交及齐套结果，并保留揭纸/滚动正常性。无原生或真人证据时不得宣称最终通过、96、趣味提升或主动复玩成立。

## quality-r7 页架按钮局部修整（2026-10-23）

父线C12已走通B2/B5/B6关键新反馈与恢复；本轮不重开这些未变规则/Page路径。新原生P3为320大字已交页架“查看”上下断为两行，原截图在父树 `artifacts/gamehouse-quality-r7-integration/native/c12-print-b6-readonly-home.png`（实际可见区域是页架，不能凭文件名当作已拍到成品）。

独立Astra批准合同 `artifacts/gamehouse-quality-r7-print-shelf-plan/review.md/json` 取代实施线原“六组合全原生”要求。产品仅在既有 `.ps-shelf-row>button` 添加 `padding:8px 6px`；64px外宽、18/22px字号、垂直8px内边距、1px边框、至少48px触点、gap8px及自然换行均保持。内容宽由42px增至50px；大字“查看”名义44px，余6px。页名列宽不变，最长页名允许自然换行，不能固定行高截字。无nowrap、缩字、扩大按钮列或全局按钮改动。

本线只执行该新WXSS的官方WCSC限定编译、核对唯一声明净差异及允许文件指纹；回执见 `artifacts/print-shop-quality-r7/manifest.json`。未变WXML/Page/规则/动画复用r6及父线有效证据，不新增镜像测试、不重跑全仓或六关。

父线剩余原生与复评合同：

- **320大字22px原反例**：正常UI形成B6双页已交，两个“查看”均横排单行、字号不缩、外宽64px、触点至少48px；页名/状态不侵入按钮，行高收缩无叠压/横向溢出，“两页已交齐”可滚达，底栏状态正常。分别点家、山的“查看”，实际拍到各自正确标题、成品内容、只读状态，再回操作台；当前纸和两个已交页保持。
- **一个标准18px代表**：优先320标准，已有流程更便于375标准亦可。一个实际四字页名的已交页架行即可，核标签完整、宽度、触点、页名排布及一次查看/返回；不用专门重打B6双份。设备/字号重载可能丢本次内存，不假定跨退出保留；必要时仅正常重建所需样本，不清记录/调休息/注入状态。
- **430非强制**：本修整无媒体查询或视口相关按钮尺寸，六组合算术仍是预算，不标成六组合原生通过。仅实测矛盾、新宽度异常或范围扩大时补针对性430证据。
- 若padding仍不能消除断行，记录实际字体、几何、截图并返回Astra复审，不临时缩字、加nowrap或改列宽。原代码Astra复评与受影响原生由父线执行。

阶段评分继续 **95**，PR-SHELF-WRAP尚待原生与独立代码复评才可确认关闭；方案批准及本线编译不自动加分。另外4分证据保留单独核对，六关/六维96长期目标仍未完成，不作真人或最终验收签收。
