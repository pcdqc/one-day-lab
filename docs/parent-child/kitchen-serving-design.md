# 小厨房：一位一位送点心

2026-10-19，基线main25612069ed099366dd9c6f84f151791eae0216b6（贴纸花园PR #99已交付）。用户授权主线安排，重点有趣好玩；Astra只读规划/root/kitchen_play_focus_plan后主线固定本合同，精确方案独立评审通过才实施。旧双客人合同的生成/邀请/五题/容量规则保持，本合同替代其全局核对/送餐交互。不是最新真机或家庭反馈。

## 选择与反馈

当前只有全局serve，两位共用checked；配齐一盘仍需等另一盘。这是原设计行为，不冒称缺陷。改为选谁→配给谁→主动送给谁→该客人收到→选另一位。首份交付需1–3食物而非两盘2–6食物，但是否更易懂/更好玩需实际体验。仍同一入口、两食物、固定左右兔熊、五题和现有订单变化，不加新模式、食材、库存、拖拽、偏好值或随机表情。

## 唯一状态与纯规则

KitchenState去掉全局checked，仅增 `receipts: Readonly<Record<GuestId, 'editing'|'retry'|'received'>>`。phase保留edit/served；只有双方received才served。task/plates/selected/orderChanged保持。createKitchen初始双方editing/selected null。kitchenFeedback原orders/matched/missing/extra数值接口保持，无wx/存储/计时；不改createKitchen任务验证或makeKitchenTasks任何生成逻辑/随机消耗。

- select仅可选未received客人，保留两边receipt；不自动放食物。
- add仅当前选中且未received盘、容量仍4；remove按指定未received盘/食物取一份，不自动选盘。真实增减只把该客人retry清为editing，不擦另一人结果，无变化同引用。
- 移除旧全局serve动作。新增 `{type:'serveGuest',guest:GuestId}` 仅当前选中的未received客人；错误变retry、保留作品与另一人状态，重复未修改的retry送出无变化；正确变received、取消选盘，两人都received才served。匹配本身或选择/改单不自动收到。
- 新增 `{type:'takeBack',guest:GuestId}`：仅edit期间received的客人可拿回来改，原食物保留，receipt改editing并选中该盘。重新摆对未主动送出仍不算received。双方收到后整个状态锁定，不能takeBack/changeOrder/select/add/remove。
- changeOrder沿用第三档一次预定候选与phase edit，保留两盘与当前选中；只重置目标客人receipt=editing，即使此前received也失效，另一人received/retry保持；不自动选盘或交付。选中不可能仍指向received，保证原不变量。
- 非法载荷/场景/无变化返回原引用，真实变化复制，不改变输入/任务/订单快照；不兼容旧全局serve作为隐藏旁路。任务/k2邀请语义仍是相同初始/替代订单，协议和随机映射完全不变。

## 页面和触点

保留两个选盘按钮和一个底部主按钮数量。底部主按钮显示并绑定当前guest“送给兔子/送给小熊”；无选盘时禁用并提示先选。选中边框/▼标记/按钮客人一致，不只靠颜色或文字。每客received后卡显示已收到，复用有限挥手；食物仍留盘，不表现成已吃完。已收到盘原选盘按钮改“↶ 拿回来改”，另一人未收到时可点；双方received最终锁定按钮改已收到并禁用。盘内食物在该客人received时禁用、aria-label改已送给，而非等全题correct才改。

每客投影checked=receipt不是editing，received/matched=receipt为received；错误差额只属本客retry，另一人编辑不清结果。received盘内食物及反馈区只显示已送到，不能再显示取回箭头/缺少/等你送出；上一条的独立“↶ 拿回来改”按钮保留；未received仍可自愿图示帮助，与核对标签分开。全题correct仅双方received；单客收到无next/贴纸。第五题主动next才走原奖励链。

kitchenAction继续taskEvent的visible→clock→game/task/index/token守卫。serveGuest/takeBack显式解析guest与纯模块一致；拒绝旧serve。任何有效serveGuest（包括retry显示）、takeBack、select、changeOrder、最终成功轮换taskToken；同盘连续合法add/remove保持身份，不能靠旧视图对另一盘/收到盘操作。菜单/home/示范/后台/休息原代次隔离保持；原单盘厨房serve接口仅旧四段任务可用，不能绕到k2。

## 独立示范

保留12帧×900ms=10.8秒及最后900ms完整停留，固定独立状态，不写玩家/奖励。帧0看订单；1选兔；2苹果；3错草莓；4取回；5补苹果并指送兔；6主动送兔；7选熊；8草莓并指送熊；9主动送熊；10两位各自收到；11准备好自己试。明确帧6仅兔收到，帧7–8熊仍未收到。示范卡按每客received显示，主示范按钮/指向与真实当前客人对应；关闭/重播/预算/后台边界保持。kitchenDemoServed仍只代表两人均收到，不用它使两卡提前都收到。

## 分工、验证与交付

6.1 Sol可只写packages/family/kitchen.ts及tests/family-kitchen.test.ts；主线单写Page三文件、真实模板/Page测试、审核描述与文档，不交叉。规则状态/动作类型依本合同；新断言不能删弱原生成器/任务校验/immutable覆盖。

1. 纯规则：兔先/熊先；一人received另一人retry/edit不相互抹掉；只能选中者送出；错送保留作品与重复无变化；takeBack不清食物、须重新主动送；改单命中已收到/未收到只影响目标；最终锁定；无效guest/旧serve拒绝、不可变输入。
2. 固定原生成代码与完整旧夹具，8/30/26池、各seed五题/改单、旧四段与.k2协议逐字不变；不提高TS目标、不加依赖/网络/权限/素材。
3. Page及实际WXML求值：两种先后、两盘都摆对但只送一人不得next、独立错误/帮助/重新选择、received食物禁用与aria、拿回再送、改单、连续增减与旧边界事件；覆盖五题仅一次贴纸，另覆盖错送retry后旧add/remove不得清新反馈，当前身份连续增减仍有效；以及一客received/另一客selected+retry时改单命中前者，只重置目标、后者selected/retry与两盘保留。不把作者探针称原生布局。
4. 单客received时覆盖示范关闭/重播/10.8秒结束不污染，后台、计时到期、旧next/serveGuest/takeBack/旧全局serve等不补成功/奖励；第五题临界和跨休息保持。贴纸花园/预算失败修复和所有原游戏回归保留。
5. 两树40实际旧件已备份至pre-kitchen-serving-build/main-build；真实配置不直接读取/哈希/复制/覆盖。实现后定向+完整npm run check、packet/review与库/pub/音频精确不变、1.5MiB包预算，再精确实现新上下文评审/修复复评，按已有授权PR/CI合入、官方CLI内部预览，保留所有历史。

验收重点：无口头指导能否找到第一盘并送出；收到后是否知道选另一位；是否自愿换先后/改单，能否自行结束。尚无家庭数据，不据工程检查上调60分或证明喜欢。匿名离线、休息及原UI/资源STOP保持；真人签收、家庭/双端/分享及平台正式发布仍待实证，总目标未完成，不建自动化。
