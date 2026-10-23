# 《山泉分水站》验收与证据账 quality-r7

本轮按原独立Astra `gamehouse-quality-r7-water-drag-plan/review.md/json` APPROVE完成限定代码候选；仍待父线新head工程检查、原Astra代码复评及受影响原生。阶段95保持，不预加分；六关、固定六维96及真人/儿童理解、趣味、复玩目标未完成。

产品仅改本款play.ts：一次有效松手授权，保存一个带完整身份和首次end起1500ms截止的最终client落点；所属render完整release后只读验证、唯一当前测量、先消费再最多一次preview。普通input原字节保留，正式水仍须用户点“倒过去”。重复end/release不续期或重放结算；授权耗时及readonly检查跨过截止点也拒绝。

shortState统一清落点、timer、gesture及query；覆盖scroll（含scrollTop不变）、resize、hide/unload、新可见实例、取消/多指、tools/换关、新动作、rest/unprepared/epoch/unknown、新render和数字fallback。fallback从清理后的正式模型重新projection，不重放旧拖动patch。没有改触点协议或滚动容错，未加原生追踪。

**最终55/55定向测试exit0**，保留基线44项，新增11个异步组覆盖两个ack竞态、唯一测量/单次消费、重复/乱序回调、1499/1500/1501及未派发timer、授权与readonly耗时、失效矩阵、降级重投影、坏载荷原负向、busy及后续独立tap。预览前正式局不变；确认后本局(5,0,0)、已交(0,3)。

**实际main owner/facade单例与正常Page桥接5场景exit0**：两个ack阶段下end used200；release/query跨毫秒0额外写；confirm used500；hide used600且active=null。clear后的迟到ack/query零读零写、不重建记录；unknown release无补写。共享API未mock，但Map、时间、视图、几何及触点为合成环境，不是原生结果。

owned类型诊断0、非拥有21条既有诊断；隔离包40,375字节，不能替代父线全仓/累计预算。WXML/WXSS/规则/JSON/checker原字节，复用r6 WCC和r2 WCSC有效证据。精确基线/新SHA、净diff、命令/退出、失败历史和机制见 `artifacts/water-share-quality-r7/manifest.json` 及 `summary.md`。最终入口 `run-current-checks.py` 的四条命令均exit0；首轮50/51的测试等待错误与后来51/54/55通过日志均保留。

父线C11已报告r6下320大字正常关卡、L5/L6恢复与历史对照，同时两次拖倒取消；旧原生不能覆盖本修复。父线复评后仍需320大字及375代表性正常/短拖、预览取消确认；两次原生根因尚未确定。没有改shared、模板/样式、规则水账、Git/PR、配置/AppID、真实记录/休息或UI。Terra不在可用子代理模型中，按AGENTS由主会话回退执行定向命令。

---

以下r6及更早历史的“当前”仅指当时，本轮以以上r7为准。

# 《山泉分水站》验收与证据账 quality-r6

本轮已按独立Astra quality-r5方案限定批准完成WA-1/WA-2实现与本线验证，供父线集成和独立代码复评；**不是整体完成、原生通过或96通过**。本款独占计划见 `water-share-quality-r6-plan-20261023.md`，精确基线/审批指纹见 `artifacts/water-share-quality-r6/baseline.json`，冻结交件以同目录 `manifest.json` 为准。父线传入4ddaa6ae、1256/1256及CI成功仅为此前版本回执，不覆盖新产品。

## 本轮变化与实际证据

- WA-1：有效正式L5/L6b、d=(0,3)及已证明八态持续显示当前量不出1和最近交付恢复提示。先判非broken且实际game存在，避免从默认初态或损坏交付栈推断。正常/数字共用同一投影；未改变倒水、交付、撤回、恢复或历史状态。
- WA-2：L6两份各自曾完成后在原结果区显示明确“曾完成”的两份独立8格历史分配对照；当前是否合格仍独立。a-only/b-only、其它关不提前显示；不增加玩法、反问、限制或生态节水结论。
- `targeted-tests` **44/44，exit0**：保留原40项规则/页面回归，新增4项有实质反例的测试。测试内反向有限图枚举生成两关各八个不可前向完成态，再从合法开局沿真实WXML可见/可用按钮重放；共32个normal/numeric死区场景，每步会话合法、broken=false，取消恢复确认不改正式局、确认恢复严格等于各自实际checkpoint。320合成窗口、大字状态下文字/入口可用，但不冒称真实布局/滚动通过。两条(4,1,0),d=(0,3)仍可A>P；未交/齐交/L6a/坏栈不误报。历史对照覆盖两种完成先后、normal/numeric、undo/reset及共同A>B开手的原合法较长解。
- 实际main owner/facade单例与正常Page分包 **18条合成路径通过，exit0**：两关各八态恢复提示8/8；16份快照各自精确恢复，L6a先完成→L6b路径保留原a状态；两条可解对照不误报且真实确认完成。没有注入正式水账或伪造快照，Map/时钟/视图/几何是隔离模拟，不是真实原生。`actual-page-results.json`保留路径、实际previous和交付checkpoint。
- 本款类型诊断0，非拥有文件21条既有诊断，owned检查exit0；不是全仓类型通过。官方WCC exit0，stdout58,036字节、stderr空。WXSS字节未变，复用r2 WCSC exit0精确产物。隔离正常分包4文件37,856字节，仅静态引用唯一主包facade；不代表父线累计总包。

复现入口 `python3 artifacts/water-share-quality-r6/run-checks.py`；本轮五条命令全部exit0，精确argv/退出码/日志在 `command-results.json`。Terra未在当前可用子代理模型列表中，按AGENTS回退由主会话执行确定命令，未另派模型。没有重跑全仓、CI或未变字节官方CSS检查。原计时/token/epoch/生命周期实现未变，只按已冻结r4复评证据复用该范围，不能把旧全仓结果当新head通过。

产品净变化仅Page TS、WXML及Page测试；另新增本款r6计划、更新本验收账。规则、checker、规则测试、Page JSON、WXSS、共享及旧审计文件保持原字节。本轮无新失败，r5原非法L6b投影及纠正重放的跨realm首轮断言失败保持旧证据；未覆盖或倒填。

下一步由父线导入显式清单→新head全仓/预算→原独立Astra代码复评→320大字受影响长提示/操作恢复和历史对照原生。当前没有UI/原生、Git/PR/共享写、配置/AppID读取散列或真实记录/休息操作。固定六维96、具名内容/权利/适龄及儿童家庭理解/趣味/主动复玩缺口均保留，score=null。

---

以下为r4及更早历史，原文“当前”仅指当时，本轮以以上quality-r6为准。

# 《山泉分水站》验收与证据账 r4

当前为 **implementation-04（r4）存储副作用边界修复候选**，供父线集成与原独立审查复评。六关、七委托变体、固定六维96及真人长期目标继续保留；本轮冻结不代表整体完成。父线历史回执：r3集成head `666dfc45f1404bdda1fa8e0b7730c6f843f4585b` 全仓1165/1165；该回执不覆盖本轮新head。

## r4 当前交付与验证边界

本轮只改本款Page、模板、页面/实际runtime测试，并抽取测试共用harness。规则、题面、checker、规则测试、WXSS、Page JSON和已批准方案保持原字节；没有追加玩法或共享实现。正式交互先检查token、epoch、可见实例所有权、show generation和session，再允许完整快照或结算。跨epoch旧退出失败只进入本地过期说明和可重试退出，不继承新预算；旧onHide、重复隐藏、旧定时器和迟到视图回调不会改变新活动。同epoch当前退出失败仍可恢复，存储失败不冒充隐藏。

移动、测量和视图确认使用 `readStateChecked` 只读守卫；正式开始、松手、确认及当前定时回调仍使用完整快照和正常计时。`shownWaterPage`仅是Page可见实例租约，不是第二套预算runtime。当前只读失败保留正式水账与交付历史，取消短暂态并给出pending重试；恢复后继续正确计时。

| 本轮实际证据 | 结果与限制 |
| --- | --- |
| 四份定向测试 | 53/53，exit0；其中13项使用实际main/facade/owner单例与正常分包桥接（原6项加边界7项），共享API未mock；Map、时间、视图和导航为合成环境 |
| 旧回调与输入 | clear后旧退出失败不重建记录；新epoch活动不被暂停；旧hide、token、timer、视图ack及同epoch另一可见Page的旧回调均零写；stale/hidden分支还断言零读 |
| 跨毫秒纯帧 | 每次事件推进1ms：60次move、10次measure、20次render/ack均零存储写，正式水账不变。该游戏没有RAF引擎，未将20次视图确认冒称真实RAF |
| 正向计时 | 调用实际注册的当前interval：2000ms时used1000；松手2100时1100、确认2200时1200、hide2300时1300并清active。故障4000/恢复14000/结算16000仍used5000，保留正式进度 |
| 类型检查 | 本款owned诊断0，exit0；非拥有文件21条诊断，主要缺本地publication及旧调用方nullable适配。不是完整typecheck通过，交父线最终集成检查 |
| 官方模板编译 | WCC exit0，stdout 57,830字节，stderr空；WXSS原字节未变，复用r2 WCSC exit0的精确产物及hash |
| 隔离分包 | 4文件合计37,521字节；静态依赖唯一主包facade，不复制runtime。不能替代父线累计包预算 |

实际依赖按父线明确授权同步，仅作只读验证依赖，**不列入本轮integrationFiles**：`family.ts` SHA256 `e001d625e7b63264f75a49ad61613c16dafe9608c7e9c0f7690f2d5238dc0d70`；`family-runtime.ts` `b67479118e0b4aa7bececb897d2f736adf3f9f729bd4dc7e595b77c0f4d2eff2`。实际父线publication只读依赖为 `401b00d40f3f040e98a6a96102e7e4a616c2de30e9e55b00a37879e9a9aab521`。实际bundle元数据记录依赖来源与单例桥接；未生成共享配置或publication。

复现入口为 `python3 artifacts/water-share-20261023/implementation-04/run-checks.py`；精确argv/cwd/退出码见 `command-results.json`，最终注册interval强化后的测试回执见 `final-targeted-result.json`。源码未变的类型、模板与构建证据沿用本轮已通过结果，不重复执行。父线原probe、r3复现1/7通过6失败、首轮50/53、两条owned类型失败及修复均保留在 `failure-history.json` 和原始日志；没有覆盖失败记录。当前冻结以同目录 `review-manifest.json` 绑定，`freeze.py --check` 校验精确拥有文件与证据库存。

待父线：仅导入清单7份净变更，生成新head并统一全仓check和累计预算；原独立Astra复评副作用边界；真实原生当前/过期退出、pending重试、拖动取消及320/375/430标准/大字。原生由父线独占，窗口/信任尚待解决。独立固定六维96、内容/权利/适龄及儿童家庭证据仍未齐；本线不自行打分或宣布全部完成。冻结后保持候选不变，待明确复评反馈再迭代，下一步边界见 `next-actions.json`。

---

以下为r3及更早历史，原文中的“当前”仅指当时；本轮以以上r4事实为准。

# 《山泉分水站》验收与证据账 r3

当前为 **implementation-03（r3）共享读取故障适配候选，已收口冻结，待父线唯一一次全仓检查、新head与独立复评**。沿用已建立的本款长期目标，不重复创建目标，不以manifest或测试数将六关/96/真人目标标为完成。父线回执：r2已集成至 `60db4c872d8590adbd56e5ea381c3734fefe8a27`，W1/W2/W3独立关闭；随后共享P1的最小方案独立PASS，本轮按该方案仅适配本款Page及测试。数理规则与题面不变。

## r3 当前交付

- 正式准入、预算、字号同用一次完整 `readFamilySnapshot(active)`，不再调用展示fallback `readState` 判权或取字号。`childBudget(false)`只在hide/exit纯结算时调用并忽略nullable返回。
- read/invalid/conflict进入独立unavailable视图，取消选择/试倒/手势/确认草稿，保留所有正式关卡、当前委托、水量、交付、最近一步、交付快照及曾完成。不将未知当作prepared=false或休息结束。真正可靠epoch改变仍按合同清空旧Page会话。
- 读取失败有可见重试与退出；冷未知明确“还没有开始新的工作台”，热未知明确“本次正式工作台和交付进度保留”。准备helper失败不创建新局，未知不撤销旧准备。退出失败与读取失败可同时显示，旧导航回调仍受请求/生命周期守卫约束。
- 恢复先取得完整inactive快照；若恢复play，开放操作前再取新的完整active快照，第二次失败重新unavailable。不能拼接两次读出的权限/偏好/预算。`persisted:false`仍使用可信状态但显示“当前计时尚未保存”。
- onLoad明确建立每Page独立的正式状态Map，fresh Page不继承其它实例的引用；刷新不清真实休息，也不恢复旧Page内存试验。

## 已执行的最小证据

| 证据 | 当前结果与限制 |
| --- | --- |
| 本款三份测试文件定向运行 | **46/46，exit0**：原14轨迹/300状态/4047动作、既有代码/UI恢复回归、9项snapshot故障矩阵，以及6组真实共享facade/Map回归 |
| 真实共享代码与normal分包桥接 | 未mock shared API。直接bundle父线提供的family-runtime/family源码，本款分包通过既有bundleMiniProgram桥接唯一实际main输出；分包输入不含第二family实现。wx存储仅VM合成Map，不触碰设备真实数据 |
| 真实Map故障 | 冷read失败且write可用时零默认写入，未来rest/字号/故事保持；真正missing仍需显式准备；热读失败只结算到发现时刻一次；读写双故障、只恢复读、全部恢复均保留最新非预算字段；第N次完整读失败不借用上次许可；invalid/conflict不覆写；旧准备与nullable退出恢复正确 |
| 精确时间线 | t=1000开始，t=4000首次读失败，t=14000恢复，t=16000结束，实际共享预算used=5000。故障间隔未补算，hide再unload不重复累计；多个正式关卡与L6交付快照保持 |
| 实际API类型 | 本款TS诊断0；当前独立树全程序仍有21条非本款诊断（含缺publication和旧Page nullable预算迁移），不登记完整typecheck通过。父线最终集成统一检查 |
| 官方WCC | 当前真实WXML新编译exit0，stderr空，产物57,202字节 |
| 官方WCSC/规则证据 | WXSS与数理/独立checker/规则测试/Page JSON均与r2精确一致，复用r2有效WCSC exit0。源hash与复用输出hash在unchanged-contract.json；没有无变化重跑 |
| 隔离分包 | 4文件合计 **35,118字节**。此隔离build不单独宣称main验证；真实main/桥接证明在real-bundle.json与6组Map结果。总包预算待父线 |

实际复现入口：`python3 artifacts/water-share-20261023/implementation-03/run-checks.py`。精确argv/cwd/退出码、stdout/stderr在本目录command-results.json；API使用静态审计仅为调用边界补证，不算原生或额外质量分。

### 依赖快照与“真实bundle”的精确边界

本线只读使用父线WIP共享实现，未修改或回传覆盖shared文件。实际验证时：family.ts SHA256 `f8f4825b84c6e1d020258d57e354841080e4c12431f96930179bf97b14080104`；family-runtime.ts SHA256 `79f8595453bce1d4e0b25dfe3e0fd4d2fe1332eb8364d56bf3e3663ef5881395`。本树缺生成的静态publication，所以真实main测试只读解析父线现有的实际 `family-publication.json`（SHA256 `401b00d40f3f040e98a6a96102e7e4a616c2de30e9e55b00a37879e9a9aab521`），没有造内容/运行时shim、没有复制到shared路径。该静态数据映射及全部实际输入记录在real-bundle.json。

核心API直接运行，只有wx I/O、时间与Page视图确认是隔离VM的合成环境。它证明实际runtime与分包的读故障边界，不代表完整小程序各入口、真实设备读写/休息、native布局或共享P1全部关闭。父线最新核心小修及全部其它Page迁移需在最终head统一复测；本候选不等待二次同步，也不将旧依赖记录冒称最新core通过。

### 失败、自查与范围

首轮新增snapshot模拟40例中37通过/3失败：两项是测试harness漏返回已有runtime引用；fresh Page断言还发现准备路径迁移后注册定义Map的引用共享问题，已将每Page初始化移入onLoad。修正后40/40，再补实际facade/Map6组并合跑46/46。所有原失败和工具结果保留于failure-history.json及targeted-01/02日志，没有删除或写成原本通过。

当前净变化：Page TS、Page WXML、Page模拟测试，新增 `tests/family-water-share-runtime.test.mjs`，以及本验收账。原r2字节在r3 before/归档，差异在product-diff.patch。当前冻结清单为 `implementation-03/review-manifest.json`，明确绑定所有自有源码、真实/模拟证据与依赖观察。无Git、UI、配置、真实存储、清缓存/休息或发布操作。

## 下轮工作与真正外部关口

**可独立推进的下一步（新分析/下一候选，不暗改冻结r3）：**

1. 给真实facade/Map harness增加延迟setData/rect回调与读取失败交错；验收：旧回调不能解除unavailable或恢复试倒，正式状态/交付快照/预算used保持精确。
2. 核实际同runtime fresh Page/hide/show在真实休息与读取恢复交错下的引用和令牌；验收：新Page不继承旧游戏Map、未来rest截止时间不改变、未知间隔不计时、旧事件不影响新Page。
3. 只读核冷未知/热未知/冲突/未保存/退出失败的中文状态矩阵及调用图；验收：错误主题和下一动作明确，无“已准备/已保存/休息结束”的未知态误报。API静态审计本轮已做，不重复执行无变化检查。

**依赖父线或真人：** 最终共享core与全部13Page/家长页集成、唯一一次全仓check与累计包体；新精确head的共享P1独立代码复审；当前unavailable/重试/退出叠加、320/375/430标准/大字及手势风险的真实原生验收；固定量表独立Astra96及具名内容/权利/适龄、儿童理解/趣味/复玩/家庭观察。可读的下一步与验收细节在next-actions.json。玩法实质变化先交Astra方案，不用“继续运行”越过关口。

长期目标仍未完成。r3交付后保持该候选不变；父线明确反馈或下一候选的独立证据另行标识，不反复重跑已通过的相同检查。

---

以下为r2及更早阶段历史，原文保留供追溯；其中“当前”仅指当时，不覆盖上文r3事实。


当前为 **implementation-02（r2）修复候选，待父线集成、原独立Astra复评与真实原生复验**。本轮按父线明确转交解除相关冻结，实现代码W1/W2/W3、UI P2a/P2b及轻量容器样式调整；并未自行关闭独立审查发现或签96。数理合同、规则TS、题面/独立oracle与共享文件保持原样。

## r2 当前交付与已取得证据

父线已将r1集成至 `cb4ad60f9d748fcf73b5d9140ac400a5c9d3aed7`，并回传946/946、官方WCC16/WCSC17、主包1,423,080/总1,756,458字节；这些是**父线旧候选回执，不是r2新通过记录**。新独立代码会话 `01a164a6-ca8b-7173-90fc-f2e7ae4e514d` 对r1给出REQUEST CHANGES（本款0P1/3P2）；UI会话 `01a16393-c1da-7311-8b68-c9f57cfb325e` 的明确同批建议亦由父线转交。

r2在本款独立树实际完成31/31定向测试（exit0），包含原有14轨迹、300状态/4047动作与8项新增精准回归。官方WCC、WCSC均exit0；本款TS诊断0。隔离分包4文件合计 **33,425字节**（JS22,278、WXML7,604、WXSS3,498、JSON45），仍只静态引用唯一父线facade，不复制runtime。此树全量类型检查仍受缺共享publication及3条连带诊断影响；父线集成后的r2完整check/总包预算待执行。

复现入口：`python3 artifacts/water-share-20261023/implementation-02/run-checks.py`。精确命令、退出码、stdout/stderr与编译产物在该目录 `command-results.json`；修复前失败与修复中发现的测试/守卫问题保留在 `failure-history.json`。当前源码/证据冻结清单为 `implementation-02/review-manifest.json`。不得以旧r1 manifest绑定r2源码。

### 本轮变更与精准核验

| 发现 | 实际变更 | 当前工程证据与尚缺边界 |
| --- | --- | --- |
| W1 数字降级吞业务反馈 | 数字模式状态说明与业务反馈分开；fallback不再覆盖projection生成的实际事件/拒绝理由/水量账；L5恢复入口保留 | 由真实WXML可见文本检查L4“只剩3/至少留4/未倒”、普通倾倒、交付、撤回与L5退交付恢复；不是只查numeric=true。真实降级复验待父线 |
| W2 prepare/rest/tools退出失败不可见 | 独立exitNotice在所有视图共同顶部显示，当前请求失败仍保留实际许可/epoch裁决；退出按钮可重试，正常新操作/新show清除旧失败 | 四种视图都用实际模板可见文本与启用按钮检查失败和重试；重复/过期/hidden回调不复活旧请求。原生异常路径待父线 |
| W3 旧取消干扰新手势 | 取消先校验token/可见/epoch/leave、当前session/layout/源、适用触摸id，再取消当前手势；相邻touchStart/move/end及根多指入口也先拒绝旧token。当前cancel允许中断尚待ack的绘制，因为它不移水 | hide/show后的旧cancel保持新gesture；不匹配手指取消被拒绝；当前有效cancel立即清gesture/重绘正式状态，包含pending-ack回归。迟到事件注入是VM证据，不是假称原生排序 |
| UI P2a 已交盒仍给交水入口 | 按当前d值显示“已交齐”并禁用重复交水，未交盒可用；不以ever永久锁定 | 已交/未交并存、完成后undo、连续退交付都核了真实模板可用性，ever=true仍可恢复。盒最小112px与数量行不变，实际像素/触点待原生 |
| UI P2b 重复反馈及L6下一关 | 反馈仅具体事件（如“小杯向二号盒交3格”）和守恒事实；当前/曾完成/进度/恢复提示/下一步集中反馈后的结果区，撤回按钮在同区；L6单份完成指明未完委托，两份曾完成用“再玩另一份委托” | 普通倒水/交付反馈逐项断言，L6a-only/L6b-only/both入口与文案均覆盖；无下一关泄漏。375/320/430与大字的真实结果区滚动仍待父线 |

低成本视觉建议已落实：普通容器较轻单线，选中仍是粗框/内描边并有“已选”短句，握柄弱底色、48px高度保留；容量8px/格、80px槽、144px容器触点行与盒尺寸声明未改。18/22仍为真实CSS值，**不据此声称原生字体或触点测量通过**。

本轮实际净变化仅 `play.ts`、`play.wxml`、`play.wxss`、`tests/family-water-share-page.test.mjs` 与本验收账。其余本款规则、设计checker、规则测试与Page JSON均与r1精确一致；原已获PASS方案SHA仍为 `6a03c0a3772c49b4c670996be5614360a52fc8cb9c3d02fdbc3705a240b237cb`。r1拥有文件的修改前字节保存在r2 `before/`，映射见 `baseline.json`，四份源码/测试净差异见 `product-diff.patch`。

### 原生/审查证据边界与下一步

已实际读取父线C6 observation与独立审查native receipt：旧head在375×667标准模式已走六关、L6双委托及L2满杯拒绝、L5早交3后确认退回快照并恢复。该回执的缺口仍包括实际拖动/取消、320/430及大字、L4保留拒绝、hide/show/真实休息/异常恢复等；**本轮Page/模板改变后的受影响UI、反馈和手势须复验**。没有将旧截图冒记为r2完成。

父线下一步按r2精确manifest导入→生成新head→完整工程/官方集成检查→真实复验→原独立Astra关闭W1/W2/W3及UI复评。风险清单见 `native-retest-targets.json`。当前不计算数值分；内部目标96与真人内容/权利/适龄/理解/趣味/复玩及长期家庭观察全部保留。没有Git、共享文件、UI、配置、真实休息、记录、发布或手机码操作。

r2冻结后仅在明确新反馈时解冻受影响文件，不重复未变化的检查，也不因局部回归通过将整体标为完成。

---

以下为 implementation-01 的历史记录与原方案矩阵，保留用于追溯；其中“当前”只指当时，不覆盖上文r2事实。


当前为**实施候选 implementation-01**：独立 Astra 方案已获 PASS（会话 `01a1647d-f1c2-7d11-a618-6671bdf974b4`，0P1/0P2），父线已转交实施授权与真实 session-only 准备接口。六关/七委托变体已实现；本款23项定向测试、4047动作交叉校验、官方WCC/WCSC与隔离分包构建均exit 0。**完整集成check、真实原生、独立代码审查、96分与真人证据仍缺，不能称整体完成。**

## implementation-01 当前实施证据

冻结方案原文件未修改，SHA256仍为 `6a03c0a3772c49b4c670996be5614360a52fc8cb9c3d02fdbc3705a240b237cb`。本验收账从已批准r1追加实施证据；追加前，原审查manifest的15份原字节已全部归档到 `artifacts/water-share-20261023/implementation-01/approved-inputs/`，映射及原hash在 `approved-input-map.json`。原方案审查manifest不是当前代码清单；当前以 `implementation-01/review-manifest.json` 绑定源码、证据与本验收账。

实际实现文件：

- `packages/family/water-share.ts`：冻结7变体、有限无损倾倒、交付、状态校验、一步撤回、最近交付快照栈、完整目标与当前/曾完成。
- `miniprogram/src/subpackages/water-share/play/play.{ts,wxml,wxss,json}`：原生点按/独立拖柄、试倒/确认/取消、数字工作台、选关待选与有效状态、两委托独立内存、预算/epoch/生命周期/显示失败恢复。
- `tests/family-water-share.test.mjs` 与 `tests/family-water-share-page.test.mjs`：实际规则和实际WXML可见/启用控制驱动的页面模拟；不是原生布局/触摸/滚动的替代品。
- `scripts/water-share-design-check.mjs`：另存冻结题面，逐格oracle对实际TS核300状态、4047动作、14条轨迹。L6a两个同目标盒换序只算两条轨迹，不声称两种认知策略或复玩证据。

复现入口（仅本款检查与专属artifact产物，不改共享文件）：

```sh
python3 artifacts/water-share-20261023/implementation-01/run-checks.py
```

| 实际检查 | 当前结果及边界 |
| --- | --- |
| `node --experimental-strip-types scripts/water-share-design-check.mjs` | exit0；300物理域状态、4047动作、14轨迹，与实际TS逐项一致 |
| `node --experimental-strip-types --test tests/family-water-share-page.test.mjs tests/family-water-share.test.mjs` | exit0；23/23。覆盖14条纯点按完整解、L4预检整次拒绝、L5死路交付回退、连续回退/撤回栈一致、待选取消、仅重摆当前份、L6独立水账、最终end重测、多指/取消/旧布局/查询超时、合成tap无动作、epoch/许可/真实休息、冷Page不补休息、显示故障与陈旧回调、退出失败 |
| `node artifacts/water-share-20261023/implementation-01/typecheck-owned.mjs` | exit0；本款拥有的TS诊断0。它是完整TS程序诊断的归属投影，**不是完整typecheck通过** |
| 首轮 `node_modules/.bin/tsc --noEmit` | exit2：缺共享 `family-publication.json`，其后3条implicit-any；均在非本款文件。没有生成/修改共享文件绕过，由父线集成处理 |
| 隔离分包构建 | exit0；4文件共32,337字节：JS21,325，WXML7,494，WXSS3,473，JSON45。仅两个输入（本款rule/Page）；单一静态依赖 `../../../lib/family-runtime.js`；不打包第二runtime、不输出假facade。父线实际主包与累计预算待集成 |
| 官方 WCC | exit0，stderr空；官方二进制 `.../app.asar.unpacked/node_modules/wcc-exec/wcc` 直接编译真实本款WXML，stdout产物55,538字节 |
| 官方 WCSC | exit0，stderr空；同目录`wcsc`直接编译真实本款WXSS，stdout产物4,483字节 |

精确argv/cwd/退出码与stdout/stderr见 `implementation-01/command-results.json`；官方编译产物为 `official-wcc.js` / `official-wcsc.js`。不把官方编译结果冒称原生运行或原生CSS支持。

本次新增短暂态只在Page内：当前份/待选份、选择源、试倒token、渲染/查询generation、最近一步和最多两份交付快照；退出卸载全部清除。真实休息与准备只由父线facade裁决；readState仅读取大字偏好。显示采用两阶段ack：待确认画面及解除busy均确认后才开放输入，超时/抛错先以同一正式状态切数字工作台；旧成功回调不能解除新降级的冻结。两个显示通道均失败时只允许重试显示/退出。没有Canvas。

失败与修正保留在 `implementation-01/failure-history.json`：首轮15测试13通过/2失败，校正了L6b必须走可见第6关入口的测试路线、尚未试倒时应点同源取消的测试操作，并修复握柄轻点落在握柄区域时的选择逻辑。之后补了最终查询1500ms未返回的有界取消、短暂反馈不跨hide/show、空杯握柄原因、多指取消已有试倒、选择样式不挤动布局等受影响检查。当前23/23，不用失败历史充当当前通过记录。最后自查还补了显示ack与最终落点查询返回时的准备/真实休息裁决，防止画面先恢复成可操作状态；对应新回归已通过。

### 父线下一步与真实缺口

1. 将本款明确文件集接入主线；normal subpackage route 为 `subpackages/water-share/play/play`（root `subpackages/water-share`，pages `play/play`）。共享app/home/预算/facade由父线独占，本线未改。helper读取的是父线提供的真实依赖快照，不提交这两份shared文件。
2. 补齐共享publication生成后运行完整`npm run check`，正式桥接主包构建、累计预算及旧游戏回归。隔离包32,337字节不能替代总包统计。
3. 真实微信工具走六关（第6关两份）完整点按；拖柄最终落点与多指/取消风险；L5先交3死路再退交付；L4拒绝；后台、真实休息自然结束、退出失败与显示降级路径。模拟中的时间/故障注入不冒充真实休息或原生故障。
4. 320×568/375×667/430×932各标准与大字，记录实际windowHeight/安全区、字高与触点；特别检查大字L4长拒绝、L5双盒/长反馈、L6切委托与操作面板滚动末端。当前18/22/48来自真实WXSS与模板结构，**尚无实际原生测量或截图**。未借页面模拟证明布局可用。
5. 首次代码必须新独立Astra会话，针对父线实际base/head净差异、当前manifest和真实失败/原生证据；本线不自签代码、原生或96。低于目标继续按具体反馈修复复评。内容/权利/适龄/理解/趣味/复玩及长期家庭观察仍待真人。

当前目标保持active。当前候选交给父线后，源码、检查脚本、模板和被绑定证据冻结；只有明确新反馈才解冻相应文件，不暗改等待审查的候选，不无意义重复同一通过检查。下面保留原方案阶段证据与验收矩阵作为历史/合同；其中“待方案PASS”“尚无实现”等句只描述r1方案交付时点，不覆盖本段当前事实。


## 本轮冻结交付

- `docs/parent-child/water-share-plan-20261023.md`：完整动作、七个委托变体/六关、14条逐步解、反例、恢复、交互、状态/生命周期、小屏容量与后续关口。
- `artifacts/water-share-20261023/specs.json`：全部容量、初态、交付目标、保留量、终态、两策略与反例。
- `model.mjs`：不依赖产品的规划参考模型与完整前向枚举；`verify.mjs`：另写逐格移动oracle，独立枚举状态域/可达图并回放证书。
- `certificates.json`：逐步before/amount/after、所有可达状态/边、最短步数、反例与恢复；`verification.json`：实际检查汇总。
- `sources.json`：已读一手来源的主张边界、未采用的失败、原创材料及真人缺口。
- `reproduce.py`、`command-results.json`与两组stdout/stderr：实际复现入口、参数、工作目录、退出码及输出。
- `review-manifest.json`：精确相对文件清单及SHA-256，绑定方案/验收/模型/oracle/数据/证书/命令/来源。自身不自哈希，所有绑定均不涉及AppID配置。清单只覆盖本款获准文件。

所有路径除两篇docs外均在 `artifacts/water-share-20261023/`。本次未触及原有目标文档WIP、node_modules链接、其它游戏、共享runtime、配置或真实记录。没有安装依赖、创建子代理/新会话/自动化、commit/push/PR、UI/浏览器/CDP、账号或发布操作。

## 可复现的模型检查结果

在 `/Users/johnsig/github/one-day-lab-water-share` 执行：

```sh
python3 artifacts/water-share-20261023/reproduce.py
```

它按顺序执行下面两条独立命令；本次两条实际exitCode均为0，stderr均为空。输出会重建本研究的证书/结果文件；不执行产品构建或读取项目配置。

```sh
node artifacts/water-share-20261023/model.mjs
node artifacts/water-share-20261023/verify.mjs
```

| 变体 | 合法物理状态域 | 全动作比较 | 开局可达态/边 | 最短 | 两策略步数 | 反例恢复续走 |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| L1 | 15 | 135 | 6 / 18 | 2 | 2 / 2 | 撤回后1步 |
| L2 | 23 | 207 | 15 / 54 | 2 | 2 / 2 | 2步 |
| L3 | 24 | 216 | 16 / 58 | 7 | 7 / 8 | 1步 |
| L4 | 27 | 324 | 14 / 41 | 9 | 9 / 11 | 9步 |
| L5 | 79 | 1185 | 55 / 219 | 8 | 8 / 10 | 退交付后7步 |
| L6a | 53 | 795 | 33 / 116 | 3 | 3 / 3 | 4步 |
| L6b | 79 | 1185 | 55 / 219 | 3 | 3 / 3 | 3步 |

合计300个合法物理域状态、4047个动作比较、194个按变体计的可达状态、725条有向合法边；实际11605个assertion，包括额外坏输入、逐步证书、不可达终态与守恒检查。计数不等于质量分或产品测试数。

独立性：oracle不调用参考模型的valid、goal、actions、graph或min量取公式；它每次逐格从一端减、另一端加，独立BFS，再比较模型结果。两者共同读取冻结题面，这是规格的共同依赖，仍可能共同接受一个设计上不好玩的题面；独立Astra和真人观察继续必要。完整域枚举含非初态可达但物理合法的状态，不宣称穷举Page历史或所有触摸序列。

已核：每条合法边总水量相等；量杯不过量/不负数；无暗补水；每份交付整杯且只交一次；拒绝不修改输入；容量不足只接剩余量；保留预检整次拒绝且不截断；14条解均达到完整终态且无重复状态凑步；L5早交3后的8态前向图无解，撤回快照后可解；L6同一开局的A>P在两份委托中有不同合法性。

### 已知尝试、失败与限制

1. 来源访问：USGS water-cycle页面返回400 timeout，未读到内容，未绕路。方案删去了对水循环/生态事实的依赖，只采用已打开的NIST容量/体积定义。
2. 规格草拟时L1曾把A设为小杯、B为大杯；预冻结前统一为所有关A大/B小并全量重新生成、回放证书。没有把旧规格输出沿用到现冻结hash。
3. 数学结果揭示L5“交3优先”必须精确到状态：开局直接交3会死路；已留出1时先交3可成功。方案和反例已明确区分，不能在实现中写成泛化错误提示。
4. 当前规划模型检查无失败。它尚未验证产品reducer、单步撤回/交付快照栈真实代码、Page事件或视觉；研究证书的快照恢复仅验证恢复后的物理状态可解。
5. 18/22/48与460/640–720px为布局合同和预算，未用真实字体、原生windowHeight或触摸命中验证。不能登记“六档适配通过”。
6. 运行时准备helper尚待父线提供；本阶段没有修改或假造runtime。后续旧token、休息和清除epoch用真实facade合同验证。

## 产品阶段必须补齐的证据（均待执行）

每次结果绑定实际源码hash/修订，注明工程模拟、官方编译、原生或真人，不跨层引用。以下矩阵是计划，不是通过记录。

| ID | 检查路径与最小断言 | 层级/责任 |
| --- | --- | --- |
| M1 | 7变体完整域4047动作与14条证书回放真实reducer；查量与终态，不只查成功布尔 | 实施线定向工程 |
| M2 | NaN/Infinity/负数/分数/越界/缺字段/乱id/坏交付/重复盒/保留量/总量损坏不被接受；纯函数不改旧状态 | 实施线定向工程 |
| M3 | 撤回普通动作、撤回交付同步弹栈、连续退回交付、普通动作后退交付、重摆当前份、切关保留、L6独立账、当前合格与曾完成分离 | 实施线状态与Page模拟 |
| I1 | 所有关纯点按完整流程；取消源/预览、改选、错误量/满杯/空杯、合法预览与正式水量区别 | 实施线Page模拟＋父线原生 |
| I2 | 拖动move指向B但end落A/行外，必须按结束点；rect延迟/布局改变取消；多指/touchcancel立刻恢复正式水位；touchend+合成tap恰好消费一次 | 实施线事件序列＋父线原生 |
| I3 | 拖倒握柄内移动，板面/正文外拖滚动；仅点按可完成所有动作；没有跨层透明触点 | 父线原生 |
| I4 | 旧preview token、版本变化、双击确认、旧gesture id、重复交付、旧setData回调均无额外移水 | 实施线工程 |
| L1 | hide/show保留正式状态、清预览；不同epoch拒绝旧动作；预算耗尽/自然休息/恢复不篡改真实记录 | 实施线受控模拟＋父线自然原生 |
| L2 | resize/大字切换取消手势并重测；快速切关/委托，旧异步回调不能更改新关 | 实施线模拟＋父线原生 |
| L3 | setData抛错/延迟/超时，冻结新提交、同状态数字降级、恢复重绘；图形隐藏仍能完成；退出失败反馈与进度保留 | 实施线受控工程＋父线受控原生 |
| U1 | 320×568、375×667、430×932各标准/大字：实际字体≥18/22，触点≥48，按钮垂直居中；记录窗口和安全区，不能只报CSS | 父线原生六组 |
| U2 | 每组捕获最拥挤L4保留规则拒绝、L5两盒状态与长反馈、L6委托面板；正文/按钮/账本可完整滚达，无裁切、遮挡、跳动 | 父线原生六组风险分配 |
| U3 | 第1关无需教程从点源到第一份水变化；按实际时间记录操作；数值/水位同步，常规屏与大字均能继续 | 父线原生；儿童理解另记 |
| C1 | 每个真实WXML官方WCC、WXSS官方WCSC退出码，模板不使用mustache实体表达式，不将else/for放同节点 | 父线工具/实施线修复 |
| C2 | 本款定向检查、完整npm run check、构建及共享分包预算/包体增量、旧游戏回归 | 实施线定向＋父线集成 |
| N1 | 每关一条原生完整路径，第6关两份；至少一次先交3死路与退回交付恢复，一次L4保留拒绝，一次撤回后当前不合格 | 父线本机原生 |
| R1 | 新独立Astra首次方案审查及阻断复评；实际PASS回执绑定本manifest | 父线协调，待 |
| R2 | 首次代码另开新独立Astra，准确base/head净差异、有效工程/原生、失败历史及修复复评 | 父线协调，待 |
| H1 | 不同具名真人内容/权利/适龄签收；儿童理解、趣味、自愿复玩、家庭观察分别记录 | 真实参与者，待 |

若父线真实facade/官方工具不能在独立树使用，先交本款必要文件及失败原因，由父线在合法集成树执行，不能复制配置或用mock“通过”。本阶段不运行完整npm check，因为没有产品变更且它不能代替方案审查；不据此声明工程完整通过。

## 固定评分和交付关口

因果20、首次理解/发现20、操作恢复20、状态反馈15、视觉适配15、后续决定10，总目标96。当前分数：**未评**。可玩性/理解/趣味不是本模型自动得分项；硬阻断（数学错误、丢水增水、状态损坏、恢复失效、关键控件不可达、旧token越权）必须单独关闭。

后续顺序：独立方案实际PASS → 父线提供session-only准备helper及模型切换 → 本款产品实现/定向修复 → 父线集成/完整检查/官方编译/原生反馈 → 精确代码独立Astra及复评 → 父线授权Git集成。真人和长期观察缺口不隐去，也不伪造签收。正式发布/真实分享/账号操作/预览码不在本次范围。
