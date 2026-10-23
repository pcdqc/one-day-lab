# 咔哒出发箱：验收与证据账

2026-10-23；规则packing-v1，生命周期合同PB-P2-02/r3。**原r3已由父线整合，既有代码发现已在限定Astra复评关闭；本轮新增PK-1反馈修订按独立方案APPROVE实施，新代码仍待父线整合、独立代码复评及受影响原生验收。未评分。** 原六关方案PASS见 `artifacts/packing-box-20261023/plan-pass-receipt.json` 与 `astra-plan-review-03/review.md`；本轮限定合同见 `packing-box-quality-r6-plan-20261023.md`，结果以quality-r6 manifest及文末账为准。原获批方案文件保持原字节以便核hash；其首段NOT PASS及下列早期未实施表格均为历史状态，不覆盖最新回执。

以下研究及前两次NOT PASS记录作为历史保留；当前实现证据与未完成条件见文末“实施候选冻结账”。方案PASS不代替代码、原生或真人认可。

## 研究阶段声明（历史证据）

| 项目 | 实际证据 | 状态/限制 |
| --- | --- | --- |
| 精确六关初态、物件、委托 | `artifacts/packing-box-20261023/levels.json` | 方案draft，非批准题卡 |
| 全部完整装法 | 格掩码枚举与独立首空格铺矩形枚举集合完全相等 | 3×2为4；4×2为96；4×3为552 |
| 先书杯完整取出 / 只垫 / 交集 | 独立排列检查每一步抽取 | 140 / 276 / 68；先书杯可行但只垫不可行72 |
| 从固定初态可达 | 六关分别检查显式收回→试摆→确认路径 | 各4/96/552/552/552/552条，到达2308个关卡-布局组合；不等于每条UI路径已测 |
| 扫掠与首次接触 | 平移格掩码 vs 矩形区间oracle | 552×6=3312；另有隔一格仍阻挡的反例 |
| 六关完整解与恢复 | `certificates.json`，16条/334步，每步有正式/试摆/快照/版本 | 既有初态、至少两条策略、非法摆放、先后、只垫、编辑清戳、取消/撤销/重摆、重复取物 |
| 校验器拒绝篡改 | 5个突变：假通过、未恢复、旧戳、复制物件、错版本 | 全拒绝；不是产品安全测试或所有坏输入穷举 |
| 第一手来源范围 | `sources.md` + 官方网页本轮读取 | 只支持Rush Hour滑块阻挡机制；不证明本作学习效果/适龄/趣味 |
| 小屏18/22/48 | 方案容量表及最拥挤状态矩阵 | **设计合同；无原生测量/截图通过** |
| 代码与UI | 无产品TS/Page改动 | 未测试、未编译、未评分 |

## 复现及版本绑定

所有命令cwd必须为 `/Users/johnsig/github/one-day-lab-packing-box`，不依赖项目配置或第三方包，不安装依赖：

```sh
python3 artifacts/packing-box-20261023/model.py
python3 artifacts/packing-box-20261023/verify.py
```

审查包统一复现入口（执行上述两命令，保存实际exit/stdout/stderr/source hash，再刷新白名单manifest）：

```sh
python3 artifacts/packing-box-20261023/run-research.py
```

`review-manifest.json`列精确方案/验收/关卡/模型/oracle/证书/枚举/扫掠/结果/来源/命令记录SHA256和字节数；不散列任何AppID配置、其他树或敏感文件。manifest自体不参与自引用；它不能代替独立评审。研究产物约2.3MB，不作为小游戏包体，不属于96KiB实验目标的可发布资产。所有完整JSON留作本机审查，不提交/上传由本线决定。

本轮研究命令实际运行记录由`command-results.json`机器产生，最终文件hash以manifest为准；运行期间发生过的失败见下表和`failure-history.json`。没有运行 `npm run check`、产品定向测试、WCC/WCSC、原生工具或全包预算：尚未获方案PASS且无产品变更；不借规划阶段生成/修改共享构建内容。

## 已知失败与修复证据

| 次序 | 实际命令/出口 | 观察、原因及处置 |
| --- | --- | --- |
| 1 | 首次 `python3 artifacts/packing-box-20261023/model.py`，exit1 | `AssertionError: mat-then-book-cup`；候选次序杯→书→筒→盒→球→垫过早抽筒，垫还在扫掠区。没有把失败改成通过；修正合法路线为杯→书→球→盒→垫→筒，并保留阻挡规则。之后生成与独立oracle复核exit0。 |
| 2 | 文件发现命令中的 `rg --files -g AGENTS.md packages miniprogram tests scripts docs artifacts` 无匹配exit1 | 下级目录无额外AGENTS；串联后续发现未执行。仅工具检索，不是规则测试。 |
| 3 | 对 `miniprogram/src/shared` 的路径假设错误；`rg`报不存在，zsh glob无匹配 | 通过 `rg --files miniprogram/src` 找到实际 `miniprogram/src/lib/family-runtime.ts`。没有写共享文件。 |

这些记录不将首次失败冒称当前失败，也不删除失败历史。当前研究验算仅由最终机器回执支持；任何方案或模型修改须重跑受影响证据并刷新hash。

## 实施后必须取得的证据

| 层级 | 验收内容 | 当前 |
| --- | --- | --- |
| 独立方案 | 新独立Astra，六关/交互/合同/模型/小屏/范围；明确PASS或阻断 | PB-P2-01已由独立复评关闭；PB-P2-02/r3待同一独立Astra复评，整体仍NOT PASS |
| 规则定向 | 产品规则与独立oracle按全部布局/扫掠对照；完整证书重放；库存守恒、无效/非整数/NaN/越界/未知ID/坏朝向/损坏状态 | 未实现 |
| Page模拟 | 点按完整六关；拖动最终落点重算、多指取消正式重绘、取消/撤销/返回/重摆/选关、重复点击与旧token | 未实现 |
| 生命周期 | prepare、预算与真实休息、epoch；hide/show/unload、resize、大字/动效；陈旧measure/Canvas/动画回调；draw失败降级及重试；退出失败 | 未实现；只经父线提供唯一runtime facade |
| 官方编译 | 真实WXML/WXSS官方WCC/WCSC，不用mock代替；禁止mustache实体转义和else/for同节点 | 未运行 |
| 项目工程 | 父线集成后完整npm run check；旧游戏回归；主/分包各1.5MiB、总4MiB项目预算；本款增量实验目标96KiB/主包4KiB | 未运行；不删旧资产换容量 |
| 原生流程 | 父线独占微信工具；每关至少一条真实完整流程，截图/回执绑定版本；按风险分配失败与恢复 | 无证据 |
| 首次代码审查 | 新独立Astra按base/head实际净差异+检查+原生失败历史 | 未开始 |
| 内部评分 | 因果20/首次发现20/操作恢复20/反馈15/视觉15/后续决定10；目标96；硬阻断单列 | 未评分 |
| 真人签收 | 不同具名真人的内容/权利/适龄审核；儿童理解、趣味、自愿复玩、家庭长期观察 | 待真人，工程不能填补 |

### 关键状态路径矩阵（实施检查合同）

1. 关1重叠与越界：预览可见且无库存变化；取消/新位置/合法提交；合盖缺件不能通过。
2. 关2竖筒任意锚点都不可装入；旋转后的合法位置能放；试摆旋转不变正式布局、取消保留原向；重复确认只提交一次。
3. 关3初态C：书被球挡且0位移；手取球后书可取；另一路返回装箱恢复球，交换书球再取。试拿不许装箱编辑。
4. 关4同C：先拿球拒绝而非物理堵；先书杯两种次序接受；前两件不够判过，必须六件取完。书杯若互相挡可按合法顺序取，不能要求两者同时初始畅通。
5. 关5同A：试拿书拒绝、试拿垫被书杯挡；B仅取垫通过，五件位置严格等于该份快照。不能用曾取走又自动放回的假结果。
6. 关6：A先书杯通过→返回→只垫失败→编辑B清全部戳→只垫通过仍未全关合格→返回→先书杯通过。反向委托顺序也可；同位置确认/取消不清戳，编辑后撤销也不复活戳。
7. 暂停恢复：仅同session、同epoch且准备有效时，hide/show、真实休息及选关来回保留剩余、顺序、快照、撤销历史和戳；取消试摆。epoch变化或准备失效必须终止旧session并清全部六关状态、当前/曾完成戳、撤销栈、退出请求及旧令牌；退出失败先核当前Page/request/session/epoch/visible归属；prepared用于裁决prepare/rest/play，不是处理所有失败的前置。具体时序见下节。
8. 拖动：最后move合法而end越界；move越界而end合法；end落另一格；移动时第二指介入；cancel/hide/resize/旧token；均检查领域状态、正式重绘和可继续点按。
9. 绘制/异步：Canvas初始失败、resize重建失败、晚回调、成功动作后draw失败；切原生完整可玩，重试画面不重置规则。动效关闭时结果和反馈等价。
10. 恶意/破损输入：未知piece/level/mission、方形r1、r2、负数、超界、NaN/小数、重复库存ID、非法快照、旧revision戳、重复事件；拒绝不损坏最近合法状态。

### 生命周期复评：确定预期及证据边界

首审报告：`artifacts/packing-box-20261023/astra-plan-review-01/review.md`。唯一P2是“epoch/准备失效后的正式状态没有确定转换”，不是数学模型失败。r2已加入确定转换表、onShow先读取后裁决、全关session清除范围、refresh新Page行为及T0–T5时序；`astra-plan-review-02/review.md`已在方案层关闭PB-P2-01，但指出退出守卫吞掉prepare失败的PB-P2-02。本次r3仅修该导航合同。本节是**待实现验收合同**；未写Page、未运行生命周期模拟/原生测试，不能自签PB-P2-02关闭。

| 场景 | 实施后必须断言的结果 |
| --- | --- |
| e1关6部分通过→hide→e2准备失效→show→重新准备 | 初始s1关6B版r，bookCup已取完六件且passes={bookCup:r}，matOnly未试；hide保正式值；show读e2后在任何旧局面重绘前清s1所有关卡、history、trial、当前/曾完成戳与退出请求，显示prepare；e2准备成功建立s2，默认关1，选关6为A六件全在箱内、revision=0、trial=null、history=[]、passes={}、everComplete=false。新预算休息则rest，绝不复活旧B或戳 |
| 同epoch准备失效并重新准备 | e1/s1准备false同样清全关；重新prepare(e1)建立新s2，旧session事件即使epoch相同仍无效 |
| 同epoch且准备有效hide/show/rest/resize | 正式布局、revision、快照、剩余/取出序列、history、两类戳逐字段不变；预览、手势清除；按真实预算rest/play，不能自动放回已取物件 |
| onShow初始化/读取失败或读取中epoch变化 | 先pending，重读唯一共享facade的budget/epoch/偏好/prepared；未得到一致结果不得进入play或接受领域操作；失败显示原因/重试，重试不写预算 |
| refresh新Page且准备有效 | 全新session固定初态，默认关1，不恢复旧Page内存；真实预算/休息与共享偏好不变；有休息则rest |
| refresh新Page且准备失效 | prepare，无旧局背景/戳；休息原因可见、准备主按钮停用、退出可用；重新准备不绕过真实休息 |
| 有效退出失败 | 同Page/navigationGeneration/requestId/ownerSessionId/epoch且visible=true，就消费本请求、解除其busy、显示错误/重试；不要求prepared=true。ownerSessionId在prepare为null，仅匹配当前无session。读取后prepared=false→prepare，读取未完成/失败→pending；仅有效当前游戏session且prepared=true才按预算rest/play |
| 迟到退出失败 | request被新重试取代、hide、unload、epoch变化、已有游戏session准备失效、session创建/替换后，旧失败不清新请求/busy、不改view、不复活旧局；prepare稳定prepared=false不反复撤销其新导航请求。单纯rest/resize不撤销导航身份，只有玩法token失效 |
| 迟到prepare/取物/Canvas/测量/动画 | e1或旧session/token一律拒绝；重新准备仅绑定当前epoch，动画不能补发通过戳 |

r2只修改两份合同文档和显式manifest；模型输入、脚本、16条/334步证书、枚举/扫掠/验证输出均保持原hash。首审已经独立复现且逐字节一致，r2与r3均按父线指示复用该数学证据，不重跑未变化的枚举。`command-results.json`保留原运行时绑定的旧文档hash，不能解读成执行过本修订生命周期；当前文档hash在新manifest中，manifest的amendment明确区分旧数学回执与本次文本核验。

`run-research.py`仍是初版完整研究复现工具，会重写命令回执与manifest；本次文档复评不要用它代替仅hash核验或声称生命周期已运行。需要重新枚举时可分别运行model.py/verify.py，再由父线协调保留复评版本绑定。未变化证据的复用不表示独立PASS或取消任何后续实现/原生关口。

### PB-P2-02/r3退出合同修订与receipt

复评定位是plan r2第96/98/102行与acceptance第88/89行：prepare明确可退出，失败却要求prepared=true。修订将导航归属与恢复玩法资格分离，并定义无游戏session时ownerSessionId=null；epoch及旧session失效规则继续优先。为让最新预算进入rest时仍能给有效退出失败反馈，单纯休息/resize只取消玩法token，保留导航generation；hide/unload/epoch/session变更仍撤销导航请求。

| 必测时序 | 确定期望 |
| --- | --- |
| NAV-PREPARE：prepare、prepared=false、session=null→点退出n1→当前失败 | n1被消费，pendingExit=null，busy=false；留prepare；“未退出，可重试”和退出重试可见可操作；不建立游戏session，真实休息/预算不变。休息时准备主按钮仍禁用 |
| NAV-PLAY：s2/e2关6部分通过→退出n3→当前失败 | 消费n3并解除对应busy；正式布局、revision、trial快照/序列、history、两类戳均不变；预算可玩→play；回调时预算进入休息→rest并保留失败反馈；不恢复过期view |
| NAV-STALE-EPOCH：n3→epoch变化或s2准备失效→旧失败 | 先清旧s2所有正式临时状态与旧请求；失败忽略，不能复活旧局。新prepare退出n4的有效失败仍须反馈，不能被一概prepared守卫吞掉 |
| NAV-STALE-OWNER：prepare n1→新游戏session建立/被n2替代/hide/unload→旧失败 | owner/null、request、Page或可见性不匹配，旧失败不改新session、新request、新busy或view |

`artifacts/packing-box-20261023/pb-p2-02-r3-receipt.json`为合同修订receipt，记录四类期望、文档hash、静态文本检查和未执行范围。它**不是Page/原生导航失败运行证据**。当前manifest绑定review-01、review-02及receipt；原模型与334步数学回执保持不变。当前PB-P2-02仍待同一独立Astra复评，未写产品，不重跑枚举，不放松旧epoch守卫。

### 原生最小分配

- 六关各完整点按一次；关1与关2分别覆盖非法位置与转向，关3覆盖物理受阻及局部修，关4覆盖任务先后拒绝，关5覆盖其余原位，关6覆盖两份同布局和编辑失效。
- 关2/3分配拖动合法/非法最终松手；关6分配多指、后台、恢复、Canvas降级、退出失败；单次操作不能被重复算为覆盖多个未执行场景。
- 320×568、375×667、430×932各标准/大字，按方案拥挤矩阵核实际触点、字号、所有按钮可达、文本换行/垂直居中、状态切换稳定。关6一过一未过+三行反馈+六件材料为强制拥挤样例。
- 页面available windowHeight、safe区、字体设置、实际稿件hash和失败回执随证据记录；桌面模拟不冒称真机/儿童观察。

## 责任与边界

本线只可写专属规则、分包、tests、design-check、两个文档与artifacts；当前阶段只方案和研究。父线独占shared app/home/runtime/预算/canonical/Git与本机UI；不自行子代理/新会话/自动化/发消息/commit/push/PR。不访问或hash/copy/stage两份AppID配置，不改sparse/checkout、不装依赖、不删WIP/树/历史/缓存/记录或改真实休息。现有目标文档WIP与node_modules链接保留。


## 实施候选冻结账（2026-10-23）

交付状态：可交父线集成/原生与首次独立代码审查的本线候选，尚非整体完成。精确路径/hash以 `artifacts/packing-box-20261023/implementation-manifest.json` 为准。该文件创建后本线冻结所列源码、测试与本验收文件，只有父线明确新反馈才解冻受影响文件。

### 已落地行为与本线证据

- 产品规则 `packages/family/packing-box.ts` 覆盖获批六关、试摆/提交/取消、转向、收回、撤销新版本、试拿快照、真实扫掠、委托先后/其余原位、同版两戳、曾完成与当前完成、重摆。
- 独立原研究16条334步已转成可提交的专属测试fixture；产品每一步结果与全状态hash一致。另由测试内独立矩形oracle枚举4/96/552布局、对照3312个扫掠结果与140/276/68完整策略集合，不依赖渲染判过。
- Page使用父线真实 `packingPrepared/preparePacking(epoch)` facade快照；真实family.ts/runtime.ts在测试中只打包一份。缺少的生成JSON用官方项目 `loadFamily()` 按canonical内容在内存投影，不写父线lib、不伪造准备函数。Page测试为VM模拟，不是微信原生。
- 14个定向测试通过：真实WXML可见/可用按钮走完六关；NAV-PREPARE/NAV-PLAY/NAV-STALE-EPOCH/NAV-STALE-OWNER；e1关6部分通过→hide→e2→重新准备；刷新固定初态/真实休息；旧按钮token；编辑清戳及撤销/重摆；最终松手重算、多指/旧取消/滚动/后台取消正式重绘；Canvas延迟/失败/降级；320/375/430标准/大字的规则几何。
- `scripts/packing-box-design-check.mjs` 对本款TS/Page/scene及实际共享依赖图检查，0类型诊断；静态核WXML表达式、分支、18/22/48及滚动布局。独占分包闭包保持唯一外部family-runtime，不复制main库。最新构建字节见最终owned-design日志；该量不含父线路由接入或累计全包预算。
- 官方独立WCC/WCSC实际exit0，输出、各命令argv/exit与输入hash见 `engineering/check-runs.json`。这些是官方模板/样式编译证据，不是开发者工具点击或真实设备证据。
- 初次完整命令的14测试、类型/闭包与WCC/WCSC均通过；随后仅补选中材料按钮padding以抵消边框增厚，避免材料行高度变化。只重跑受影响的design/闭包与WCSC，TS/WXML/测试未变，原14测试和WCC复用。不以重复运行次数计质量。

### 已知失败及修复

首次直接 `node_modules/.bin/tsc --noEmit` 为exit2：当前依赖快照未生成family-publication.json，出现共享导入及相关隐式any；本款窗口类型还缺screenTop。已修本款类型，使用只在内存投影canonical JSON的真实依赖图定向类型检查取得0诊断。未生成或改动父线lib。完整npm run check尚未运行，仍由父线集成树承担，不能用本款定向类型检查冒称全库通过。

自查还修复：Canvas恢复时初次回调的epoch观测、原生降级显示整件套托而非重复格子物件、试拿反馈靠近箱体、滚动/多指取消正式重绘、材料选中状态保持行高。具体实际失败与静态发现分开写在 `implementation-failure-history.json`；研究期原失败文件保持不变。

### 父线下一步与仍缺条件

1. 按owned manifest接入正常分包路由 `/subpackages/packing-box/play/play`、共享入口及全包构建；保持唯一family-runtime。共享准备快照由父线提供，本线未修改；核实际main/sub导入、完整npm run check、累计主/分包及总预算。
2. 按 `native-steps.md` 在微信工具实际点击六关，每关至少一条完整路径；核320×568/375×667/430×932标准及大字的字形、触点、滚动、反馈位置、材料行稳定与拖动取消。当前没有原生截图、真实点击或设备证据。
3. VM故障注入已核退出/Canvas失败，但不能冒称原生自然故障；真实工具无法安全复现时保留证据缺口。不得改真实休息、清记录/缓存或读AppID配置来制造情况。
4. 父线形成精确base/head与净差异后交新的独立Astra首次代码审查，按发现修复复评。当前无代码PASS，无内部96分。真人内容/权利/适龄签收、儿童理解/趣味/自愿复玩和长期家庭观察继续待证。

当前没有commit/push/PR、AppID配置访问、UI/CDP操作、依赖安装、shared或其他游戏修改。目标是持续收敛六关质量；此处只是明确冻结交审里程碑。

## r2：Canvas身份、操作邻近反馈及可信snapshot（2026-10-23）

父线已解冻本轮owned文件。原r1 manifest与engineering历史未改；新的冻结入口为 `artifacts/packing-box-20261023/implementation-r2-manifest.json`。当前是针对PB-CODE-01及UI三项反馈、共享P1的Page边界适配候选；首次代码审查仍为REQUEST CHANGES，必须由父线交独立复评关闭，未评分。

### 本轮实现与证据

- **PB-CODE-01**：packingBoard只有一个稳定template/Canvas实例。拖动输入改为独立透明覆盖层，普通/拖动只切输入层和格位控件；结束不再替换Canvas。hide/resize/切面板/未知读取仍通过原有release及generation守卫回收上下文，未绑定前保留原生正式套托图。
- 测试按真实WXML分支/template调用路径建节点身份；脱离节点的旧ctx仍能画，故不能靠异常或draw次数伪证。修复前10条探针中7条在旧节点继续绘制，修复后10条身份路径通过，覆盖合法/箱外松手、取消、多指start/move、touchcancel、滚动、hide/show、resize与旧查询返回；每条再继续点按检查当前挂载节点。
- **UI反馈1–3**：材料紧接箱口、位于长说明/控制组前；初态一句引导，详细说明留操作面板。选中、当前试摆原因/长反馈、确认/取消与转向集中在packingWork，禁用原因贴具体控件。完成结果和下一关相邻并成为主行动，合盖检查降次级；实际编辑后恢复未完成/曾完成提示。L6两份状态与整关结果独立，无第7关。低成本材料小图保持真实矩形套托比例，已取物件沿用试拿快照朝向，没有圆杯/圆球碰撞替代。
- **共享P1的Page适配**：sync只消费 `readFamilySnapshot(active)` 的同次可信state/budget；未知进pending、保全关正式session/layout/mission/序列/历史/戳，清预览/手势并释放Canvas。epoch改变仍清旧session。cold pending先持有可靠epoch，可退出；pending不撤销导航请求或清busy。读取失败与当前导航失败分别显示；旧失败不释放新请求。Canvas及拖动测量异步回调也重新核可信状态。
- 最终 **35个Page测试通过、0失败**，实际bundle使用父线family.ts/runtime.ts，最终测试强制要求真实API，已移除合同mock兜底。Map故障覆盖冷/热读失败且写可用、读写双失败、恢复读但写仍失败、完全恢复、invalid/conflict、单次可信读、prepare拒绝新许可但保留旧准备、当前/旧导航失败与同步抛错、旧Canvas/测量回调。1s开始/4s故障/14s恢复/16s停止断言只计5s且重复hide不重复计时。
- 定向类型/实际共享依赖图0诊断，官方独立WCC/WCSC均exit0，独占闭包 **51,774字节**。本轮日志与逐命令exit/hash见 `engineering-r2/check-runs.json`；未重跑不受影响的规则枚举或父线全库check。

### 复用与未关闭边界

数学规则、scene、规则测试、334步fixture及页面JSON均与r1一致；复用其独立4/96/552、140/276/68、3312扫掠和334步结果。父线已在整合60db4c8上完成991/991、官方整合编译与包体核验；它们是旧候选证据，不代表新增共享P1和r2已通过全库。共享family.ts/runtime.ts只读使用、未回传覆盖；核心仍由父线维护和统一复评。

已读取父线C7真实375大字L1–4完整操作JSON；它证明旧候选的这些流程。r2改变材料/控制/结果布局与Canvas结构，不能沿用C7截图声称新视觉/拖动恢复通过。L5/6、320/430及标准字号等仍缺原生；既有routeDone webview506 SDK错误根因未确定，不能归因或冒称由Canvas修复消除。当前没有r2原生/真机/儿童或独立代码PASS，也无96分。

### 下一轮明确短板与验收项

1. **首要可定位短板：新反馈是否实际在按钮视野内。** 父线在320/375/430标准/大字各核非法试摆、L3“球挡书”、L5“只垫/其余原位”、L6一过一未过和长反馈；确认材料/控制邻近且不会裁切或压缩48px触点。不能用本次DOM容器检查代替像素布局。拿到偏移/截图后只修语义不变的局部间距/滚动锚点，并复测受影响场景。
2. **Canvas原生短板：** 每次正常/取消/多指可用入口结束后，垫和新放物件仍在当前画面；随后点按确认成功。身份VM已闭合，原生仍要观察。不要清缓存、注入事件或篡改真实记录来凑证据。
3. **集成短板：** 父线在最终共享快照和精确新head上复跑相关受影响检查、全库/预算及独立代码复评；本线仅交专属文件及依赖hash，不覆盖shared/home。PB-CODE-03由父线处理。新增API的全13Page/事务/权限回归不在本线35项的证明范围内。
4. **冻结期可独立推进：** 只在专属artifacts梳理原生回执与明确缺口、精简重测路径；不暗改当前候选，不重复已有全量。收到具体反馈后，执行语义无变化的局部修复及相关检查；实质玩法/关卡变化先独立方案复审。
5. **长期缺口：** 内部固定六维96目标继续；来源/权利/适龄的不同具名真人签收、儿童理解/趣味/主动复玩与家庭观察仍须真实证据，不能由工程数量或自评填补。

## r3：旧代际拒绝先于预算副作用（2026-10-23）

本轮按父线新反馈解冻：对应独立复评 `astra-code-review-02/review.md` 的 **PB-R2-01出发箱分支**，并落实高频坐标/绘制不写预算的共同约束。原PB-CODE-01/03已由该独立复评在代码层关闭；本线不自签新项关闭。kids/onHide、隐藏retry及evidence门禁等父线分支不在本线交付范围。新清单为 `implementation-r3-manifest.json`，r1/r2清单、日志与历史保持原样。

### r3行为和边界

1. 输入先检查真实可见/未卸载、token、epoch；Canvas/测量回调先检查session和几何generation；旧timer先检查捕获的clock generation/epoch；退出fail先检查当前request/owner。失配在任何snapshot或checked读取之前返回，不能为新页结算预算。
2. 观测到旧epoch时只清本页旧正式/瞬时状态、停旧clock、显示可恢复的epoch屏障，不在这个旧事件内为新epoch读取或创建记录。真正onShow或当前显式retry可以接管；coldpending的初始epoch仍是可靠内存值，退出可用。读取失败与真实hide仍是独立状态，隐藏后的retry不能重新置visible或建timer。
3. touchmove、Canvas查询/拖动坐标测量回调、draw和resize改用 `readStateChecked` 与同epoch/准备/静态休息守卫；不调用有预算写入副作用的sync。读取未知仍pending、取消预览并释放Canvas，正式局面保留。该款没有RAF动画队列，固定计数用20次真实draw入口代表绘制帧，未伪称原生RAF。
4. 正常start/end/当前操作与有效Page clock继续完整snapshot结算。开始/恢复若第一份可信快照尚无active时，用第二份完整可信snapshot开始活动，不拼接两次读取；第二次失败回pending。当前显式retry恢复后重启正确代际clock，旧clock不能因此复活。跨毫秒计时和5秒时间线均有回归。
5. 稳定Canvas节点、r2材料/反馈/结果布局、六关规则及两份委托合同保持；WXML仅为scroll补当前token，没有改格子或字体尺寸。

### 实际检查与失败历史

- 原独立Astra两条缺陷存在探针在同步最新父线核心后仍复现：旧undo和旧Canvas各写1条新默认记录。它们的exit0表示断言缺陷存在，不是修复通过。
- 新正向回归先红：旧epoch事件、旧timer/fail及高频move/measure写入失败；修复后零写。跨Page新epoch已活动时，旧hide/事件/Canvas/clock/fail全部零读取、零写入，当前预算原值不变。
- 最终Page检查 **41/41通过**：包含原35项、clear空key两种路径、跨毫秒60move/10measure/20draw零预算写、正常end/clock仍结算、隐藏retry及新epoch显式恢复。旧两条恢复测试改为“先拒绝零写→当前显式retry”，不是把旧回调重建默认记录继续当成功。
- 类型检查发现递归sync缺显式返回类型（TS7023）；补`: boolean`后类型/闭包检查0诊断。esbuild类型擦除前后模块代码逐字相等，复用41项Page结果，只重跑类型/构建及官方编译；证明与各次失败日志都保留在engineering-r3。
- 官方独立WCC/WCSC exit0；独占分包闭包 **54,286字节**。六关规则、scene、334步fixture未改，原数学和规则测试复用；不重复父线旧head的1165项全量。

父线最新两份核心只读依赖经授权同步且与父树逐字相同，仅记录hash、不作为owned代码交回覆盖。最终共享集成与其它页面回归仍由父线统一验证。r3不等于全PB-R2-01/02/03关闭，不等于新head全量或原生通过。

### r3下一步和真实缺口

- 可独立：冻结后在专属artifacts整理父线原生/Astra回执与缺口，精简受影响重测；有明确新反馈后做语义不变的局部修复及相关检查，不重复无变化全套，不扩新玩法。
- 依赖父线：按新head复评PB-R2-01出发箱分支、合并父线kids/retry/evidence修复、最终全量/预算、r3实际拖动/滚动/后台/读取恢复及六关/六视口字级证据。C7旧L1–4回执不能替代新结构与新预算边界。
- 真实存储故障和多指输入受本机安全入口限制时保留Map证据；不得修改真实记录/休息、操作配置或注入UI凑原生。原SDK routeDone错误根因未确定。
- 固定六维96目标和具名内容/权利/适龄签收、儿童理解/趣味/复玩、家庭观察继续未达；不自评、不把本次修复里程碑标为长期目标完成。


## quality-r6：PK-1限定反馈修订冻结账

独立方案依据为父线 `artifacts/gamehouse-quality-r5-astra-plan/review.md` 的PK-1 APPROVE；报告SHA及r5审计manifest SHA在 `artifacts/packing-box-quality-r6/base-inputs.json`。PK-2仍DEFER，PK-3仍REVISE，未改滚动布局或L6规则。

| 路径 | 当前期望与新增证据 |
| --- | --- |
| 无当前戳，收回书 | 正式书为null、revision/history只增加一次；“书已收回桌面。”；清选择时机不变 |
| 有当前戳，收回书/杯 | 准确物件名，追加“装法改变，原来的试拿结果需要重试。”；当前戳清，曾完成保留，当前不完成 |
| 正常落位/同位置确认 | 分别“已放好。”及“位置和朝向没变，试拿结果保留。”；后者不变revision和戳 |
| 已在桌面重复收回 | 已停用的UI不新增入口；直接向原handler重放当前事件仍只得“已在桌面，位置没变”，正式状态逐字段不变 |
| 非法/被拒操作 | 未知ID收回为拒绝，不出现undefined或假成功；碰物确认保留原正式状态及非法预览原因 |
| 撤销/返回快照 | 撤销仍是新版本需重试；返回仍“已按这次装法放回全部物件”，恢复整份快照，不混作单件stow |
| 曾完成但无当前戳 | 再放回只说已放好，不谎称刚清除不存在的当前通过戳 |
| 旧关/隐藏事件 | 旧token及隐藏事件不改变新关状态或反馈，不带出旧选择名称 |

2026-10-23本线实际执行：完整本款Page测试43/43、exit0（既有41+新增2）；定向真实依赖图类型检查0诊断，独占构建54,409字节且未复制主runtime。精确argv、输入hash、始末时间及日志在 `artifacts/packing-box-quality-r6/engineering/check-results.json`。测试使用真实Page、实际WXML、真实family facade与合成Map，不触及真实记录。通过后未改产品/测试，不重复全仓。

模型、scene、WXML/WXSS、play.json、原冻结方案及两份共享依赖均与基线SHA一致；复用其已有数学/WCC/WCSC证据，本轮未重跑。新代码仍需父线独立代码复评、整合工程检查及320大字长反馈原生验证；本线不使用几何估算或VM代签原生/家庭理解。长期六关、固定20/20/20/15/15/10及96目标保持，score=null，整体目标未完成。
