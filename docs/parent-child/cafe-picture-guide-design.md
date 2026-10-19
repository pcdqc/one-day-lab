# 小店图示说明与完整示范

基线main b9f84ced9c35c3bd08cbedc67eb94fea4c1f0795（#111），rev91/v58。用户要求有趣、少读字、清楚怎么玩，授权主线决定布局与持续交付。Astra只读规划本方案；本文件须精确提交后交另一fresh会话独立审查，修复后复评，才进入实现。玩法/声音/原生显示与家庭趣味不能因工程检查称通过。

## 问题与结果

实际Page fixture记录artifacts/cafe-picture-guide-before-probe.json：旧14帧两客同苹果，anyPerformance=false、audioContexts=0；原overlay只有emoji与静态造型，没有展示点客人如何演。首次guide主要是文字。下一批让图示说明呈现“改单→交接→装盘送出→点角色看表演”，独立演示完整走一桌，明确它是例子，不给玩家预填订单。

## 图示说明

仅改小店guide：短标题/一句邀请；用苹果一份→圆一拍、苹果草莓→圆尖两拍的静态对照显示“加一份，表演多一拍”。两种图示均由cafeBeats同一纯投影派生，避免另写映射。保留谁先点单的两角色按钮、主动begin与可重复demo，不自动播放/开声；主要开始操作不置于长说明之后。三个短图示步骤明确点单、交给伙伴、送出后点客人。图示本身只读，装饰aria-hidden、必要含义有短文字/aria-label，不设计假按钮。声音仍默认关且开关保持。

局部WXSS可换行、min-width:0、控制flex居中，触点沿用≥48px，无固定文本高度/裁切；小屏允许滚动，不强求一屏塞完。复用既有CSS角色/圆尖造型，无新图片/音频资产/依赖、无无限动画。原UI STOP保持，原生320/375/大字/读屏仅人工待验，不能以源码探针冒充布局通过。

## 16帧独立示范（每帧900ms，正常14.4秒）

示范明确“示例订单已放好”，预置兔苹果一份、熊草莓一份，均经createCafe/reduceCafe合法动作创建。每个后续帧最多一次用户动作；造型下一拍/结束为播放器进度，不冒充再次点击。

| 帧（从0） | 动作/状态 | 说明与可见反馈 |
| --- | --- | --- |
| 0 | 初始示例订单兔A、熊S | 明确示例，空盘，兔订单选中；预告○ / △ |
| 1 | 给兔add strawberry | 兔订单AS、预告○△；突出新增草莓和多一拍 |
| 2 | commit | 主动交给家人；订单保持 |
| 3 | start | 家人接好，进入装盘 |
| 4 | select rabbit | 指向兔空盘 |
| 5 | add rabbit apple | 兔盘A，当前食物标记 |
| 6 | add rabbit strawberry | 兔盘AS |
| 7 | serveGuest rabbit | 只收到，不演；点角色位置可见 |
| 8 | 模拟主动点兔开演 | 兔○第一拍、完整○△当前标记，指示点角色 |
| 9 | 自动第二拍 | 兔△第二拍；不再画点按手指 |
| 10 | 演完 | 静态已收到，清当前拍和perform cue |
| 11 | select bear | 指向熊盘 |
| 12 | add bear strawberry | 熊盘S |
| 13 | serveGuest bear | 双客收到；只收到，不演 |
| 14 | 模拟主动点熊开演 | 熊△一拍；兔静态不重演 |
| 15 | 演完，邀请换人改一份 | 结果静态，无自动swap/写玩家 |

A=苹果，S=草莓。每帧都有短行动句及明确的当前区域/客人/食物提示；优先贴近区域的描边＋手指/标签，不以颜色单独传义。角色复用现有圆/尖600ms有限动作，只有目标客当前拍重建非交互角色子节点；示范控制按钮稳定，不给演示盘添加可操作按钮。完整1–2拍预告/当前拍/形状一致，非目标客无perform cue，减动态保留当前文字和形状。

## 模型与生命周期

不改CafeState/reducer/cafePlay/音频/共享存储或真实玩家表演。扩展原demoFrames：合法独立状态＋静态区域提示＋可选仅用于board投影的Performance/目标cue。示范数据不传入data.cafe/performance，不调用startPerformance/createMotionAudio.start或写soundEnabled；所有帧都是非玩家例子。data.demoTotal取demonstration.length，模板不另写16。图示样本与演示由现有cafeBeats/cafePlay投影，不新建通用示范引擎。

继续原一个900ms _demoTimer及demoRun/cafeToken、clock预算、clearEpoch/playReady守卫。0帧立即显示，最后帧完整900ms后才demoFinished=true并清timer，overlay保留结果待主动关闭/重播；不自动关/重播/开始玩家。关闭/重播旧回调、hide/show、unload、exit失败、到期休息、clear/撤销准备均沿用既有失效策略，不恢复旧示范/声音；仅真实onShow可重新准备。开示范先停止玩家performance，关闭后作品与订单/盘/收到/help/角色保持，表演不续播。示范即使声音偏好开启也不创建音频context/中断监听；仍计入原预算。迟到不新增追赶/实时精度承诺，与现有逐帧回调策略相同。

## 范围、验证与交付

预计产品文件只有family-cafe.ts/wxml/wxss及scripts/family-review.mjs更新说明；tests/family-pages.test.mjs更新旧14帧合同并补实际WXML绑定/逐帧行为，不镜像CSS。必要时扩展既有mini-bundle真实共享cache用例，不另造通用测试框架。库/pub及rev91/v58逐字保持；预计74 manifest/42 dist，只有小店JS/WXML/WXSS变化、旧39 dist逐字保持，实际构建为准。

定向验证：guide合法角色/begin/demo路径不变；16帧明确前置订单，逐帧正确状态/区域/新增份/两拍/一拍/收到不自演/目标cue与非目标保持；末帧900ms及timer销毁；guide/order/handoff/cook/served不同玩家快照全程隔离；重播/重复旧close/replay、后台/休息/clear/playReady及重新准备守卫；开声示范仍零音频/监听，开示范停止真人表演；玩家新回合仍正常。保留全部旧业务/预算与真实共享cache检查。完成npm run check、packet/review及冻结、精确提交fresh独立实现审查/修复复评后，按已有授权PR/双CI/主树构建同步/官方CLI内部预览。复用有效证据，保护AppID/历史/两树各45旧件，保留失败证据。无upload/release/定时任务。

人工验收：不读长说明能否开始；看完例子能否找到送出后“点我演”；能否预测加一草莓多一拍；是否主动换人再试。没有家庭结果前不称变好玩或教育效果，不据工程绿灯上调60分。具名真人精确签收、iOS/Android/真实分享/家庭与平台条件及长期规模目标保留。
