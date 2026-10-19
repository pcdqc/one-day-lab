# 你点单，我来做 · 同机轮流小店

2026-10-19；基线main6041bb60a930b63a01ff7f20729bf87e29e51de4。用户已将玩法排期和设计决定交主线，重点有趣好玩；复杂规划Astra，主线固定精确合同后由另一fresh上下文独立评审，再实施。本批提供自主点单和角色交换的完整循环，不据此宣称家庭喜欢或上调60分。

## 产品与范围

儿童菜单三张旧主卡保持，新增明确次入口“你点单，我来做 · 两个人开小店”；独立family-cafe页，不把新分支塞进旧k2/亲子c1c2。现有k2禁止同单且有混合限制、c1c2走固定题/贴纸，不适合自由点单。新玩法两种食物、两位屏幕客人，每位点1–3份，可同样、纯品、混合（9种配方/81对）；不设隐藏偏好、分数、关卡解锁、倒计时或库存惩罚。

完整循环：孩子/家人选择谁先点单→自己为兔子和小熊编两张订单→主动交给伙伴→伙伴照图装盘并逐客主动送出→两位收到后自愿交换角色再点单。角色只是屏幕提示，不判断身份或现实行为。订单与装盘只在本页内存，不保存/分享/发贴纸；预算仍按既有本机规则保存。

新页初始怎么玩：① 点水果，编两张订单；② 点交给伙伴，把手机交过去；③ 伙伴照图装盘，送出后换人。可直接开始或看有限独立示范；静音完整可玩，沿用现有原创角色/食物图形或代码绘制，不新增音频、外部素材、网络/权限/数据。原知识/题/情境/coop库不改，不假升rev90/v58；新玩法/原创说明列入family-review，manifest与审核摘要实际变化，旧签收不沿用。

## 固定纯模块接口

packages/family/cafe.ts仅type复用kitchen.ts的FoodId、GuestId、Counts、Orders，不调用其运行校验/生成。导出CafeRole='child'|'family'，CafePhase='order'|'handoff'|'cook'|'served'；CafeState含orderer、phase、selected(GuestId|null)、orders、plates、receipts(逐客editing/retry/received)、help(boolean)。createCafe(orderer='child')创建order、selected=rabbit、两单/两盘全0、editing、help=false；非法初始角色回child。

reduceCafe(state,action)不可变；无效载荷/场景/无变化返回原引用，严格有限ID和自有属性，不接受原型继承动作。动作：role{role}、select{guest}、add/remove{guest,food}、commit、start、serveGuest{guest}、takeBack{guest}、editOrder、swap、help。

- order：role只改角色且保留作品；select选一位；add仅当前客人且总份数<3；remove可从任一订单取一份，不偷偷选盘。两位都1–3份才能commit；commit复制订单快照、清盘/回执/帮助，phase=handoff、selected=null。
- handoff：只主动start进入cook；不自动装盘/送出。editOrder回order、保留订单、清全部装盘/回执/帮助并选兔。界面说明“重编订单 · 清空装盘”。
- cook：select仅未received客人；add仅当前客人且盘总数<4，remove任一未received客人且对应数>0，真实增减只清目标retry。serveGuest仅当前未received客人；比较各食物数量，错则retry且保留作品，可重试/帮助；对则received并selected=null。两位received才served，不按matched自动成功。重复无变化retry仍原引用。
- takeBack仅cook且目标received：只撤此回执、选中此客人，原食物保留，须再次主动送出。editOrder可在cook使用，明确清全部装盘，订单保留。
- served：增减、送出、takeBack均锁定；editOrder可保持同一位点单者重编，保留订单、清全部装盘/回执/帮助并选兔。swap自愿换orderer，回order并保留原订单供改一份，清盘/回执/帮助、selected=rabbit；不会自动提交旧订单或自动开新轮。
- help仅cook自愿开关，不代填/送出，served后false。cafeFeedback(state)返回ready（两订单均1–3份）、matched（两盘数量匹配）、guests[guest]的matched/missing/extra Counts；收到状态始终由receipts驱动，不由此matched推断。

## 页面、事件与生命周期

新页view='guide'|'play'|'rest'，play根据cafe.phase显示。每屏一句当前行动，订单图/客人和盘子区分；编单与装盘都有明确选中客人。点盘/订单边沿仅select，水果按钮remove，与选择触点为兄弟、无父tap/嵌套button/覆盖命中，触点≥48px。收到盘为整盘takeBack、静态水果；双方收到禁用。保留手动主送出按钮。回退/重编、看我做和静态帮助均可找到；不用文字解释代替可视订单/缺多图。

所有控件走cafeAction并带cafeToken；guest/food值显式白名单。先_visible→同步familyClearEpoch/readState().playReady→clock→当前token→合法view/phase/action。选客、显式serveGuest/takeBack、阶段变化、进入/离开、后台/前台、重编/交接/换角色及示范开关轮换token；普通同客人连续add/remove（包括retry→editing）保持身份，避免吞连续点击，载荷始终明确guest/food且纯规则限制容量/非空。无变化不轮换；旧排队事件不能跨选客/送出/交接/轮次/后台继续作用。示范帧不轮换玩家控件token，关闭/重播按钮在当前示范run内可持续使用。

所有前台guide/order/handoff/cook/served/示范/静态观察均计入同一childBudget；按既有limit/休息规则。一个1000ms预算时钟，run与_visible守卫；每个动作/示范帧先clock。到期先停示范/使身份失效、清本轮订单/装盘/回执并进入rest；休息结束回guide新局，不能恢复旧报告。onHide先visible=false、作废epoch、停示范，再仅wasVisible时结算最后前台预算，清预算计时器；重复hide不暂停另一页。普通hide/show保留玩家静态阶段/作品，示范关闭，不自动续演/交接/送出。onUnload等同hide。

成功clearFamily使旧页清作品并重验playReady；每个事件与onShow均检测clearEpoch，不把清除前作品带回。无playReady直接重置并reLaunch家庭准备流程destination=kids；不自动带订单进入，也不新增准备目标协议。onLoad忽略全部query，onShareAppMessage所有阶段只通用首页，不复用残留k2/seed/任务邀请。

儿童菜单openCafe仅visible/menu且预算不在rest，可见入口无额外门。沿openMotion已修复方式先onHide结算，再navigateTo固定新页；fail/同步异常只在同_clockRun且仍不可见时onShow恢复菜单，重复/过期回调不得唤醒已隐藏页或重置花园草稿。新页退出先结算隐藏再navigateBack，失败/同步异常按同run/不可见守卫reLaunch固定首页；该回首页若再次失败/抛异常，仅相同run且仍不可见时onShow恢复当前页，重复或过期回调不唤醒别页。不得复用没有fail恢复的goHome。不要强迫存盘/签收或重新点单。

## 独立示范

14帧×900ms，共12.6秒，最后一帧保持完整900ms后停计时，覆盖层可立即关/重播。固定独立createCafe作品：兔订单→兔苹果1→熊订单→熊苹果1→主动交接→伙伴接好→选兔盘→放苹果→送兔→选熊盘→放苹果→送熊→交换角色保留订单→提示可自行改单。两张一样的订单也能玩；不写玩家或冒充真实操作。示范用独立投影/短文字和盘/订单位置，玩家状态不变，不记录成绩/贴纸/偏好，不发声。示范期间除关闭/重播与预算外，底层玩家事件一律拒绝；后台/退出/休息停止并作废旧回调。

## 分工、验证与交付

可分文件并行：6.1 Sol仅cafe.ts和tests/family-cafe.test.ts按上述固定接口；主线独占family-cafe四文件、kids TS/WXML、app.json、Page/生命周期/实际共享bundle测试、审核和文档。不改既有kitchen.ts/生成器/预算/存储/权威库；目录自动纳入manifest，仍需实际断言新文件覆盖。

最低验证：独立枚举9配方/81有序对包含同单/纯品；两种角色/先后；空单不能提交、边界3/4、不可变/非法载荷/同引用；主动交接/主动收到、错送/独立回执、取回/重编/换人、帮助不代玩。实际WXML与Page从入口到结束/换人，错送后同token连续add/remove含首次retry→editing不丢点击，所有阶段分享首页；旧k2/旧邀请/贴纸/花园草稿及导航失败回归保持；隐藏/旧事件/示范/休息/clear/写失败预算与跨页共享实际构建验证。不得用单页独立VM证明共享模块缓存。

两树各40实际旧件已备份pre-cafe-roleplay-build。实现后定向+完整npm run check、family:packet/review、真实manifest/构建体积≤1.5MiB及固定未签收包；核旧库/pub/规则/音频精确不变，独立新上下文精确实现审查、修复复评，再按既有授权PR/双CI合入、主树同步和官方CLI内部预览。原始WeChatlogs/info仅主树，不直接读/哈希/复制/覆盖/提交真实project.config.json；全部历史/分支/worktree保留。

实际小屏布局/对齐/读屏/传播、孩子与家人是否理解交接且愿意换角色、家庭/双端/真实分享、人签/平台正式发布仍待实证，工程测试不证明喜欢或教育效果。原UI/资源STOP保持，不绕路补证；长期内容规模目标未完成，不创建自动化。
