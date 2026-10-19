# 小店：直接改这一份

基线 main 185a107311cd982b1a759914bdb16c86dc252ad4（#118），rev94/v59。用户要求有趣、好玩并授权主线排版、Astra复杂规划和分文件并行；Astra只读规划 /root/cafe_direct_play_plan 后固定本合同，精确方案另交fresh独立审查。暂缓新增知识卡，长期内容目标不缩减。

## 已证实缺口与一轮体验

共同舞台默认收起，修改要绕回取回/选客/添加，每次改单首先让作品消失；只有主动再演才能看到新组合。本批不是只提前入口或增加台词，而是让同一桌的来源编辑、静态预览与真实演出连成一轮。不引入自由排序/拖拽：现有Counts不能表达顺序，先苹果后草莓仍须明确。

guide主按钮“来搭一个”直接进入空订单的共同创作，不预填、不自动演；原begin点单装送入口和picture/mystery选择保持。给兔子、小熊各选苹果，立刻看到标明“这桌草图”的圆圆小伙伴；点小熊那份，再选草莓，原子替换后草图变屋顶球；主动演这一桌。交给家人改，订单保留，换兔子的苹果为草莓，草图变风筝，再主动演。无需送餐、答题、奖励或解锁；可回原装送或退出。首次发现、理解和主动复玩仍待真人证据，不据工程通过上调60分。

## 规则与草图

CafeAction只新增 `{type:'replace';guest:GuestId;from:FoodId;to:FoodId}`。仅order有效，所有字段自有且合法，from不同于to且来源至少一份。单次更新目标counts，保总数、另一客、plates、receipts、selected、orderer；不要求先选该guest。非法/无变化同引用，冻结输入不变，不在cook换盘。

既有cafeDuetScenes/Frames播放就绪校验和帧合同不变。原cafe-duet.ts可新增独立cafeDuetDraftScenes(orders)，仅接受两客各0–3份合法整数计数；双方空返回[]。其同位配对、结果、来源和短单尾位null规则与完整态生产scene一致；完整态须逐场相同，不放宽真实播放。无wx/时间/存储/随机。

Page临时duetSceneIndex(0–2)、duetPresentation(draft|actual)、duetTarget(null|{guest,food,workEpoch})。target是该客的一份该水果，不虚构同种份的独立身份。最多三场缩略选择，改变配方后重算全部并夹紧index，不能承诺只改变所点场。单客未点时预览真实已有形状和空位，不补造另一客；草图和实际帧不写入同一结果字段。

## 输入与呈现

begin-create只在guide沿原守卫进入play/order/duetOpen/draft，保留角色/模式，真实订单仍空。原begin保持。order且duetOpen时，用紧贴画布的两客来源编辑区替换旧重复订单卡；来源现有份可选，空位可选加份，复用原两水果palette，选份时palette执行replace，选加份时执行原add。保留可取回路径、旧装送主动作。角色与交给家人改靠近编辑区，替换远处重复换先手入口。普通关闭舞台后原编辑完整可用。

pick-duet-part携guest/food/sceneIndex/workEpoch/cafeToken；真实当前所示场必须具有该来源且计数仍大于0。若播放则先停并切草图，选中该场与target。来源按钮以guest稳定key放正常文档流，不能嵌在run/frame重建节点或重叠几何触点中。空尾段无替换按钮；空订单用加份位置。场选择携sceneIndex/workEpoch/token，显式停演、进入草图、清target，不改订单/回执。选中加份位置清target并沿select。

replace事件携guest/from/to/workEpoch/token，核target与代次后调用新规则。成功停旧duet、清实际结果、递增作品代次、清target并投影新草图，轮换token拒绝重复排队替换。pick与显式选场同样轮换token。旧选份/旧场/跨改单/换人/提交事件拒绝。普通add/remove继续原连续token语义，真正订单变化仍清target/过期结果并进入草图；不得吞普通连续加减。

草图显示短标签“这桌草图”，无moving class、timer、声音或实际duetResult。主画布可选择场并显示其几何造型，缩略图为同桌预览，不是成就或额外内容。当前真实演出为actual，按原真实take/join帧投影；停止、自然结束、hide/show不得自动切回合成草图，尤其take停止不能凭空显示join。只有主动编辑、选场、选份、打开创作才切draft。play-duet先切actual再开始真实首帧；帧身份、900ms、时钟倒退/漏拍/期限与单播放器全部保持。示范打开/关闭保留玩家presentation、订单与最后实际帧，不自动续播。

served依旧只读，可按原editOrder/swap明确清盘保单再改。commit/start关闭舞台、清target/场选择/实际快照；handoff/cook无新草图、缩略图、ARIA或事件入口，即使picture也不展示。无第三CafeMode或新增持久字段/权限/网络/资产。声音默认关、原轻音、失败静音、旧监听/中断不影响新run保持。

## 示范、生命周期和验证

共同示范改成独立固定序列：预置两苹果草图→选择小熊那份→原子换草莓并显示新草图→主动take/join→换家人接着改。必要时增加帧，不为保持九帧保留过时remove/add教学。shop16/20帧不动；新示范仍默认静态、逐步/连看/暂停/从头看，静音且不改玩家。

所有新事件仍visible→clearEpoch/playReady→budget→token，预算/休息/clear/准备/卸载与原共享cache保持；hide/退出/示范停演不续播，clear/rest/unload清新临时状态。动态key仅几何节点，不重建交互控件；48px触点、正常流可增长、min-width0/换行/减少动态及来源读屏。

可分文件并行：Sol独占cafe.ts与family-cafe.test.ts实现replace；主线独占cafe-duet草图/Page三件套/两个集成测试/审核脚本与共享文档。必要回归：81配方对所有合法替换/满三份/未选客/总数/非法与原型/冻结；草图完整态一致及空单尾段；实际WXML整轮主创作→两苹果→原子替换→几何变化→演→家人接编→原装送；旧替换/选份/场、空尾段伪造、播放中编辑、普通连续增减；actual停止/后台诚实保帧、示范隔离；真实共享bundle/cache加入新事件作为clear→reprepare→freshPeer之后首次旧入口，零写/零导航不抢预算。不是原生渲染测试。

受影响定向、npm run check、family:packet/review，真实manifest/42dist/1.5MiB，库/pub/原音频不变，两树45旧件保留；精确fresh独立实现评审、修复复评后按授权PR/双CI合入并同步官方CLI内部预览。真实AppID禁直接读取/哈希/复制/覆盖/提交，原UI/资源STOP，无upload/release或自动化。原生小屏/大字/几何辨识/读屏/音画中断、家庭无提示上手/主动二改/家人接续、双端实际分享、不同具名真人精确签收及平台条件仍待。整体与长期目标未完成。
