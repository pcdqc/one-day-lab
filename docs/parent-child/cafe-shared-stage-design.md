# 小店：两位一起搭造型

基线main a86aac9b8cbfc738e4aef48f05e2f554c9f92bf0（#116），rev93/v59。用户授权主线排版和顺序，重点有趣好玩；fresh Astra只读规划 /root/cafe_replay_plan 后固定本合同，另fresh独立审查精确提交后实施。原持续目标与所有发布门槛保持。

## 一轮体验与实际缺口

原cafeBeats固定先苹果后草莓；已有九配方81对、每客独立表演。完整改单会清装盘/回执，看不同结果往往又要装送。自动串播两客不构成有意义的新玩法。本批让两人的订单共同改变中央作品，直接试演、改一处再演；这是原创假装游戏约定，不是食物、教育或效果主张。

两位各一苹果→各拿一个圆→上下叠成圆圆小伙伴；把小熊苹果取回换草莓→兔子圆与小熊尖合成屋顶下的球；再把兔子换草莓→两尖拼成菱形风筝。可请家人猜会像什么，没有故事标准答案/评分。原角色切换保留订单，家人能接着改。不限先完成送餐，不增加奖励/题数/解锁或第三种CafeMode。

## 纯模块及帧合同

新增packages/family/cafe-duet.ts，复用cafeBeats及CafeShape，类型仅依赖现有Counts/Orders。固定接口：

- CafeDuetResult = 'friend' | 'kite' | 'shelter' | 'solo-round' | 'solo-roof'。
- CafeDuetScene {readonly index:number; readonly rabbit:CafeShape|null; readonly bear:CafeShape|null; readonly result:CafeDuetResult}。
- CafeDuetFrame {readonly index:number; readonly scene:CafeDuetScene; readonly step:'take'|'join'}。
- cafeDuetScenes(orders:Orders): readonly CafeDuetScene[]；两客都必须各为整数非负、合计1–3，否则返回[]。不改输入、不接收wx/时间/存储/随机。
- cafeDuetFrames(orders:Orders): readonly CafeDuetFrame[]；每scene产生take/join两帧，index为全局帧序。

场次数为两客拍数最大值（1–3）。同位配对；较短单尾位null，不循环、不重复、不把空位当错误。两圆friend、两尖kite、一圆一尖shelter、只有圆solo-round、只有尖solo-roof。保留左右来源，可区分圆/尖属于谁。正常每帧900ms，总2/4/6帧即1.8–5.4秒；合成动作≤650ms且单次。合成步骤不是新增水果拍；表述“各拿下一份，再搭一起”。

## 界面与实际对象

Page临时duetOpen，入口仅play的order或两客均received的served；order空单能展开，播放disabled直到ready。handoff/cook一律不展示/不允许共同投影，包括picture。展开时用两位角色＋中央共同对象替换原cafe-friend/完整单客表演预告区域；下方两张订单/选客/增减保留，禁止在原大舞台后追加一张摘要卡。角色名仍可辨认。

单一舞台用原生view和原创CSS几何形；take帧各客对应侧拿圆/尖，null一侧仅静态看伙伴；join帧把同两件移中央。friend两个实心圆上下叠、上圆有简单眼口；kite两尖上下相对合成菱形、连有限细线；shelter尖在圆上方、圆向一侧探一次，圆/尖来源反向时镜像；单客尾段将其形状留中央，另一客不伪造新份。新共同舞台只有中央对象节点以run/frame身份重建，共同舞台角色及所有按钮/订单/水果不以动态key重建；原guest角色的局部非交互cue.run重建仍按既有合同保持。静态结束与减少动态时仍完整看见最终对象及短名称，无需靠长段说明辨认。正常文档流、可换行、min-width0、按钮至少48px；中央画布可固定几何高度，文字/控件不可裁切或绝对覆盖。

共同舞台有一个播放/停止主按钮、收起按钮及“看我搭”说明入口。order的原交接按钮及选人仍可用；served订单只读，“改这一桌 · 清空装盘”调用原editOrder，保留订单、清盘后仍留在共同舞台。原swap继续保留订单并换先手。收起回原桌面，不自动播放；旧装送/单客表演和秘密模式全部保留。

## 状态、身份与原播放器

Performance改为判别联合：guest增加kind:'guest'，原guest/purpose/beats/index/startedAt/observedAt/run保持；duet增加kind:'duet'，捕获深复制frames、index/startedAt/observedAt/run和作品代次。board/cafeView只给guest分支传CafeCurrent，duet不伪装成单客，旧两个16/20帧示范内guest性能补kind即可。

只复用原_performTimer、_performRun、_performSoundRun、_audioOptionEpoch、一个音频会话/中断监听，任一开演先停止旧run。Page临时duetWorkEpoch单调递增；duetResult {workEpoch,frame}只表示最后实际显示帧，且仅代次相符才投影，不入存储。duetOpen默认false，无新共享schema。

实际改单(add/remove使订单变化)、实际换点单者、commit/start/editOrder/swap先停duet，清duetResult/递增作品代次再用新订单；select、无效/同引用操作不清。editOrder/swap在允许阶段可保持duetOpen继续编，commit/start强制收起且清全部共同快照。收起同样停duet、清结果/代次；原guest播放中另一客编辑不中断合同保持，不能一律停所有播放。真实装盘add/remove不会进入duet。

共同开演/停止携带cafeToken+performRun，开关舞台沿cafeToken与阶段/真实状态守卫，不能只验布尔字段。成功开演/主动停止/展开收起轮换token拒绝排队重复；普通连续增减保留原token；自然结束增performRun、不轮换普通增减token。guest与duet切换只有一个timer。duet开始须visible/play/duetOpen/允许phase/ready，不能借伪造事件绕过handoff/cook或只摆对未送的served回执检查。

## 时钟、声音和生命周期

共用原真实表演时钟合同：首帧立即，900ms setInterval；回调先visible/run→clearEpoch/playReady→clock→复核当前run/phase/允许性，再读now和推进/发声。每次有效回调更新observedAt，包括早到；now倒退、elapsed>=总帧*900、expected>index+1或非法index直接停，不补未执行帧/动画/声音；提前只观察，迟到最多一步，墙钟总期限不延长。自然/延迟/主动停止只保留最后实际显示帧的静态画面；在take帧停止不能凭空合成join结果。正常最后join满900ms后静态保留，旧tick无效。

原guest正常/迟到/漏拍及另一客编辑不中断行为保持。duet只有join帧发一次原轻音：friend wave、kite clap、shelter palms、solo按圆wave/尖clap；take无声。每帧最多一个effect，复用backgroundMelody:false，无新素材。默认关、写失败、关后本run再开不插声、创建/选项失败本run静音、旧回调/旧中断不影响新run均沿原合同。中断停止，恢复不续播。

guide/编排/播放/静态结果/示范全部计同一childBudget。hide/退出/示范先停播放器，保留真实订单和最后实际共同帧静态，show/导航失败不续播；rest/clear/playReady失效/unload清duetOpen/result/临时代次身份。invalidateCafe只清旧页，不调用onShow/预算、不写默认存储/导航；真实onShow按原准备流程。clear→重新准备→freshPeer启动后旧页所有入口不得写回或抢预算。

## 独立九帧示范

旧shop的picture16/mystery20帧全部保持。data.demoKind为shop|duet；打开“看我搭”时选择duet，其他沿shop；在会话中固定kind。复用原overlay和静态/连看/暂停/下一步/关闭/从头看控制，只替换其场景内容。新示范独立本地订单，九帧固定：0两客各苹果的预置单；1两圆take；2两圆join；3取回小熊苹果（空单）；4小熊换草莓；5圆尖take；6圆尖join；7换家人先点（真实示例role动作）；8邀请家人改一处。3/4/7/8不保留过期共同结果，角色/订单改变按真实语义。示范静音、不能推进玩家状态/创建真实表演timer；每帧文字配对应的静态订单/当前几何画面/改单指向。默认静态且局部CSS显式覆盖新对象动画，原自主节奏/时钟身份全部复用。

## 验证及交付

纯模块可由6.1 Sol独占cafe-duet.ts和tests/family-cafe-duet.test.ts；主线单写Page/模板/样式、两个集成测试文件、审核脚本/共享文档并整合。81配方对/长短尾段/三结果/左右来源/输入不变/非法计数/空单；明确单份替换前后结果变化。Page/WXML实际一轮未装送创作→改单→重演→换先手→收起原交接装送；核真实中央几何节点、来源与帧，不只按钮文案。guest/duet互切唯一timer、旧run/token/tick/声音/监听、早到/小幅倒退/迟到/漏帧/期限、静音/中断/失败、自然结束保连续token、修改停止清结果，保留原35相关Page保障。mystery commit新结果/总帧/名称/新ARIA与dataset均消失，handoff/cook伪造事件无效；原遮罩与16/20示范保持，新九帧覆盖改一处再演与玩家隔离。

扩真实bundle/cache清除重准备用例，覆盖共同播放/静态结果/示范以及旧交互、tick、hide、unload、导航失败回调作为首入口；重复旧入口仍零写回/零导航、不干扰freshPeer预算与唯一timer。Page独立harness不能替代。受影响定向、npm run check、family:packet/review；新增模块进入真实manifest，量化dist≤1.5MiB及实际变更图，库/pub/音频与rev93/v59保持，两树45旧件保留。不为布局细节造镜像测试。

精确实现fresh独立审查、修复复评后按既有授权提交推送PR/双CI合入、同步主树并官方CLI内部preview。AppID禁直接读取/哈希/复制/覆盖/提交，UI/资源STOP保持，无upload/release/自动化。原生小屏/造型可辨认/静态与动效一致/读屏/音画中断及家庭是否理解共同创作、主动二改、交给家人接编，双端实际分享、不同具名真人精确摘要签收和平台发布均待；不能用测试证明有趣，整体目标未完成。
