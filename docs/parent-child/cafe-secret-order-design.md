# 小店：看表演猜秘密订单

基线main002979911df3de8c9cb0012b9df8fecbbd8c23bd（#112），rev91/v58。用户授权主线决定布局与玩法、重点有趣好玩，复杂规划用Astra，允许分文件并行。此合同依fresh Astra只读规划固定，精确提交须由另一fresh会话独立方案审查、修复复评后实施。是原创产品设计，不承诺教育效果或家庭喜好。

## 完整玩法

guide提供“照图做”（picture默认）与“看表演猜”（mystery）两模式，只在guide主动选择，begin后整桌及本页后续重编/换人固定，不提供中途切换；想切换回游戏屋重新进入。模式不持久化，不从链接参数进入。

picture全部原玩法/帮助/收到后表演和16帧示范保持。mystery仍由点单者编两位各1–3份，苹果圆、草莓尖、每份一拍、固定先苹果后草莓；作者看完整订单/预告。“藏好订单，交给伙伴”commit即隐藏两客订单/预告，handoff不可看答案。伙伴start后可任选角色主动“演给我看”，也可直接装盘；表演1–3拍，不自动循环，停止/结束回中性角色，允许主动重看。照观察选盘/放食物/取回/送出，错了温和提示再看或揭单，不自动显示缺多水果；成功收到只揭该客订单/完整预告，与盘比较，不自动演。双方收到后沿原规则换人或同人改一份，不新设分数/题数/奖励。

## 逐客揭单与不泄答案

Page临时mode及revealed:{rabbit:boolean,bear:boolean}，不入CafeState/存储schema；mystery不用原global help。每个未揭客在cook提供“💡 揭开这单”，ARIA明确揭开某客订单会显示答案，一点即揭、无确认弹窗。只揭该客，随后可看原差额帮助，另一客保持隐藏；同一单不可再藏成未知，takeBack仍保持已揭。成功收到同样锁存该客revealed=true。

新增纯packages/family/cafe-view.ts，CafeState/CafeAction/reduceCafe/cafePlay全部原语义不改，尤其cafePlay.canPerform仍仅真实received。Page保留原始真实状态用于规则；可渲染订单/预告/差额必须用安全投影，不能把答案交给模板后只CSS遮住。隐藏是界面玩法合同，不声称抵抗设备调试。

固定接口（pure无时间/随机/存储/音频，不改输入）：

```ts
export type CafeMode = 'picture' | 'mystery';
export type CafePurpose = 'request' | 'result';
export type CafeRevealed = Readonly<Record<GuestId, boolean>>;
export interface CafeCurrent { readonly guest: GuestId; readonly purpose: CafePurpose; readonly index: number }
export interface CafeGuestView {
  readonly answerVisible: boolean;
  readonly order: Counts | null;
  readonly play: CafeGuestPlay;
  readonly missing: Counts;
  readonly extra: Counts;
  readonly canRequest: boolean;
  readonly canReveal: boolean;
  readonly displayTrick: CafeTrick | 'none';
  readonly currentShape: CafeShape | null;
  readonly currentLabel: string;
}
export function cafePerformanceAllowed(state: CafeState, mode: CafeMode, guest: GuestId, purpose: CafePurpose): boolean;
export function cafeView(state: CafeState, mode: CafeMode, revealed: CafeRevealed, current?: CafeCurrent | null): Readonly<Record<GuestId, CafeGuestView>>;
```

1. answerVisible为picture或order作者阶段；mystery handoff始终false；mystery cook/served只有该客revealed或真实received为true。revealed仅在接收阶段生效，不能借遗留标志泄handoff。
2. 隐藏客order=null，play.trick=null/title=''/symbols=[]/beats=[]，missing/extra均零；posture/canPerform保持原事实语义。UI不显示订单、总份数、组合名、完整/未来拍、差额、“摆好了等你送出”或静态造型；角色按钮ARIA通用，不含总拍数/配方名。hidden闲置displayTrick='none'、currentShape=null、currentLabel=''。
3. request允许mystery+cook+未received+合法非空拍序；result保持真实received条件。canRequest不因揭单失去重看能力。canReveal仅mystery cook未revealed/未received。当前索引必须整数且在完整原始序列范围、purpose仍有效；否则不投影当前拍。active只该客有currentShape/displayTrick和当前文字。hidden request仅“第k拍，圆圆/尖尖”，无总数/未来/组合名，停/结束立即清当前；已揭或picture可显示原完整序列和总数。未演的未收到角色仍中性。
4. 每个当前拍有视觉造型/文字，通用苹果圆/草莓尖规则图例允许，声音可关、动作可减、可重看或主动揭单，没有听力门槛。picture完整预告/原静态收到造型/行为保持。

## 唯一播放器、交互与身份

原Performance增purpose，request/result复用唯一_performTimer、performRun、音频快照/中断监听及900ms墙钟策略，不能新建另一播放器/队列/自动续播。开始和每次tick均用cafePerformanceAllowed复核当前状态与purpose；完整原始beats只供内部播放，不能从已遮罩UI play.beats读取。合法开演从头演首拍，点另一客先停旧run；stop只停匹配run/guest，两类交叉切换不并行。

同客有效select/add/remove先停request，再执行原规则/普通cue；无变化动作不打断（例如点已选盘/已满仍加）。同客合法serveGuest（cook、已选该客、未received）成功/首次错/重复同retry均先停request，必须在previous===next早退之前处理；非法/伪造送餐不扰动run。正确收到只揭单，不把旧request升级result。主动揭开request目标先停，揭另一客不打断；result目标takeBack仍先停。另一客select/add/remove/serve/takeBack及picture帮助保留原“不中断当前run”行为。

同客add/remove所致停止不额外轮换cafeToken，保持连续点击；performRun必须失效。select/serve/reveal/mode等合法边界照原/新增规则轮换token；reveal带guest、mode带合法mode、角色表演/停止带guest+performRun，全部带cafeToken。旧mode/reveal/perform/stop事件不得跨局/客影响新状态，hidden/clear后事件先失效。

原正常900/1800/2700ms、提前重复、迟到/漏整拍/时间倒退即停、自然结束不吞连续增减、音频默认关/只主动开演/中途关后本run不重开、错误本run静音/下次主动重试、旧错误/中断监听隔离全部保持；无新WAV/底乐/素材/权限/网络，音频仍129776 bytes。

## 生命周期

| 行为 | 订单/盘/回执 | mode / revealed | 播放/示范 |
| --- | --- | --- | --- |
| 停/自然结束 | 保留 | 保留 | 停run，回安全静态 |
| 错送 | 原reducer | 不新增揭开 | 停目标request，包括重复retry |
| 正确收到 | 原reducer | 仅本客true | 停目标request，不自演 |
| 揭开 | 保留 | 仅本客true且不再藏 | 停目标request，另客继续 |
| takeBack | 原整盘保留、editing | 揭开保留 | 停同客run |
| editOrder/swap | 原订单保留、清盘回作者阶段 | mode保留、revealed清零 | 全停 |
| commit | 原规则 | 两revealed清零 | 全停后隐藏handoff |
| 示范开/关/重播 | 全保留 | 全保留 | 真人run停，不续播 |
| hide/show、导航失败恢复 | 全保留 | 全保留 | 全停，只静态恢复 |
| rest/成功clear/playReady失效/unload | 清局 | picture、两false | 全部timer/audio/listener失效 |
| clear失败 | 保留 | 保留 | 沿既有可见性规则 |
| clear→新准备→旧回调 | 不写新状态 | 旧页只清理 | 不导航/预算写回/复活，真实onShow才能开新局 |

所有原clearEpoch/playReady/visible→clock→身份→动作守卫及预算入口保持；仅真实onShow可恢复准备，不让新mode/reveal控制绕过预算。同一有效局内的退出失败恢复保留模式/揭开；新增必要的导航回调守卫：exit时捕获_clockRun及familyClearEpoch身份，旧navigateBack.fail和reLaunch.fail在任何导航/恢复onShow之前复核run/可见性、捕获清除身份与页面身份、playReady；已经进入新show的旧回调仅返回，清除/准备失效的旧隐藏页只invalidate清理，不导航/预算写回/调用onShow。真实onShow仍按原准备流程恢复。

## 模式匹配的独立示范

picture原16帧不变。mystery独立20帧×900ms、准时名义18秒，初态预置兔AS/熊S并明确“示例订单已放好”；状态由真实reducer生成，reveal/current只在示例投影，不写玩家cafe/mode/revealed/performance。复用原唯一示范timer+run守卫，开声也零音频/中断监听。每帧最多一个用户动作，表演次拍/结束为自然进度：

| 帧 | 行为 |
| --- | --- |
| 0 | 作者示例单兔AS、熊S可见 |
| 1 | commit，两单/预告/静态答案全部藏好 |
| 2 | start，两空盘、角色可主动演 |
| 3 | 点兔request，○第一拍 |
| 4 | 自动△第二拍，无再次点击手指 |
| 5 | 演完中性、订单仍藏 |
| 6 | select rabbit |
| 7 | add apple |
| 8 | serve rabbit错，仅提示再试，不揭差额 |
| 9 | 主动再点兔request ○ |
| 10 | 自动△，无点击手指 |
| 11 | 演完中性 |
| 12 | add strawberry |
| 13 | serve rabbit正确，仅兔揭单比较 |
| 14 | 主动揭熊订单，明确也可直接看答案 |
| 15 | select bear |
| 16 | add strawberry |
| 17 | serve bear正确，不自演 |
| 18 | swap，家人编单，订单留待改、清盘 |
| 19 | 静态邀请改一份再藏好；满900ms后才demoFinished |

手指只能指真实对应区域：选盘在盘、加水果在食物栏、送出在盘外操作条、揭单在该客揭单位置、演在角色；结果区只强调变化。两个关闭/重播控制在滚动内容外保持，按钮身份不随帧变。guide模式文案/短步骤/示范都匹配选择；mystery玩家中开示范不能静默播picture。末帧保持待主动关闭/重播，后台/休息/清除等失效不恢复。

## 文件责任、验证与集成

独立Sol可负责cafe-view.ts及对应纯测试；父线独占Page三件、Page/真实共享cache测试、审核脚本/文档与集成。不得跨文件写或自行提交。cafe.ts/cafe-play.ts/motion-audio.ts/资产/库/pub不改，不扩入口/路由/存储/分享/依赖。预计新增一manifest模块到75，预期仅小店三件dist改变；实际chunk变化须检查解释，不能先保证不变或静默放宽保护。

验证至少覆盖九配方81对/双角色/不同添加路径及不可变输入；纯遮罩和request/result资格；实际展开WXML文本/ARIA/class/节点中handoff/闲置/request每拍/停止/结束/retry/揭单/received/takeBack的答案边界；目标有效编辑与同retry送餐停止、另一客不中断、收到不自演、逐客揭单与旧mode/reveal/run/token事件；request/result交叉单timer，墙钟/声音失败/旧callback；两模式独立示范逐帧/末帧/玩家快照/重播关闭/静音；真实共享cache的mystery request+revealed在clear→新准备→旧预算/表演/示范/交互/hide/unload/navigateBack.fail/reLaunch.fail零导航、零写回且不抢新预算。保留全部picture既有保障，不用CSS字符串断言代替原生验收。

实现后npm run check、packet/review与有效冻结、精确fresh独立实现评审及修复复评，通过后按授权PR/双CI合入、主树构建同步/官方CLI内部预览。保护真实AppID（不直接读/哈希/复制/覆盖/提交），双树各45旧件/全部历史保留，失败中间件注明未交付。改文档用精确上下文，不全局替换通用数字污染旧证据。

原UI/资源STOP保持，无upload/release/定时任务。原生小屏/声音/减动态/读屏/真实家庭理解与主动再玩、不同具名真人精确内容/权利/适龄签收、iOS/Android/真实分享/平台与长期规模目标未完成；不得以工程检查上调60分或虚构教育效果。

独立方案初审571bdd9发现上述旧导航失败回调P2：原current()仅核_clockRun/visible。实际共用bundle/cache探针artifacts/cafe-secret-order-nav-before.json复现clear→新准备后，旧navigateBack.fail导航+1；旧reLaunch.fail写入+1、旧页visible=true且两预算timer。探针仅mock本地状态，不是用户存储或原生证据；修后须纳入真实共享cache矩阵并精确复评。初探针因重复声明fixture已有writeFileSync而语法失败、未执行，修正helper后才得到上述结果，失败说明保留。
