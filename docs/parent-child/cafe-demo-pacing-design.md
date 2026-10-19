# 小店示范：自己节奏看

基线main69c7df368d4897c76f147ca36837fff313fd3884（#115），rev93/v59。用户授权主线决定布局/顺序，Astra负责复杂规划；本合同据fresh Astra只读核对Page/模板/样式及两个测试文件后固定，再由另一fresh会话审查精确提交。公开产品参考另见play-reference-notes.md；本改动来自源码已确认的示范只能连播/重来问题，不声称竞品有相同控件或本改动证明好玩。

## 观看与末帧

保留picture16帧/mystery20帧、全部原指向/订单/遮罩/帧数据/玩家隔离/静音。打开和从头看均静态首帧，没有demo timer；下一步只在静态未完成时恰好进一帧、停住。可主动“连着看”，从当前帧重新给足900ms才进下一帧；“停住看”立即清timer、保持当前画面/指向/遮罩，之后可下一步或从当前帧继续。暂停时间不追赶、不跳帧。

手动抵达末帧立即demoFinished=true，结果一直保留；自动抵达末帧仍未完成，再完整900ms才结束并清timer；自动末帧主动暂停相当于选择静态停留，立即完成，不要求另一次确认或只为等剩余时间而继续。完成后仅重播/关闭可用；重播回静态首帧。普通hide/show关闭示范不续播，unload/到期/clear/准备失效沿原规则关闭清局。

## 局部状态与时钟

Page只增加data.demoPlaying/demoControlEpoch、私有_demoControlEpoch/_demoClockRun/_demoObservedAt；复用demoRun/_demoRun、frame/board/finished/total和唯一_demoTimer。无通用播放器或存储schema。每次启动/取消/结束前先递增clockRun，即使timer已经null也使排队回调失效。

启动/继续记录当前Date.now，创建唯一900ms setInterval；不立即前进。回调捕获demoRun、demoClockRun、页面_clockRun，先验身份/visible/demo/playing，只有当前回调才调用clock()，随后复核身份和非rest；原clearEpoch/playReady检查顺序保持。timer闭包另存独立lastSampleAt：启动时与_demoObservedAt同值，每次当前且有效的回调都先比较本次时间与lastSampleAt，正常时立即更新lastSampleAt，即使本次不足900ms；这样早到1100后再到1050（仍晚于帧起点1000）也能观察倒退。_demoObservedAt仅表示本帧真正开始展示时间，距它不足900ms不前进，合格时最多一帧并以本次时间更新它，迟到不补发多帧。时间倒退转为当前帧静态停留，不跳帧；末帧按上述主动暂停规则完成。

全部示范静音，不创建音频context/监听；打开沿原stopDemo→stopPerformance效果隔离真人表演。示范变化不写真人cafe/mode/revealed/作品/奖励。手动/暂停/末帧均继续同一前台休息预算，不延长可玩时间。

## 事件身份

所有事件仍走cafeAction现有可见性、clearEpoch/准备、预算及cafeToken检查。demoRun仅表示当前示范会话。下一步/播放/暂停/重播另验demoControlEpoch（数字或同值字符串），每次成功手动控制和新会话递增；旧next不能连跳，旧play/pause/replay不能跨控制状态影响当前段。

自动tick不轮换cafeToken或controlEpoch（自然结束也无需轮换），使用户捕获暂停事件后先发生一拍仍可暂停最新帧。关闭只验cafeToken+demoRun，不验frame/controlEpoch，跨手动/播放/暂停/自动帧仍可关闭；重播产生新会话，旧关闭失效。每个能建timer的方法额外自验visible/demo/playing/rest，失效timer不得先clock或唤醒旧页。原exit()导航守卫保持。

## 界面

只调整现有示范面板：标题区分静态/连看/完成；controls继续在可滚动demo-content之外、flex-shrink:0。沿原主关闭按钮全宽，未完成时其下两列播放/暂停与下一步（自动态下一步禁用），最后全宽“↻ 从头看”；完成隐藏中间行，只留关闭/重播。未完成4按钮/完成2按钮，原帧场景没有任何交互按钮。两列minmax(0,1fr)、min-width0、至少48px并可换行增长，无绝对叠层/强塞一屏。除关闭外控件增加data-demo-control-epoch；均保留run/token/catchtap。停止和下一步不替用户做游戏。

!demoPlaying面板加cafe-demo-static，局部明确选择器对face/ear/hand/prop/fresh设animation:none !important，保留当前圆/尖静态造型和opacity，不冻结中途变形；恢复连看可重新演当前帧有限动作。现有减少动态规则及真人动画不改，无新素材/音频/权限/网络。

## 验证与交付

扩原16/20帧回归：打开先断言静态首帧且无demo timer，再经真实WXML play-demo显式连看；保留五阶段隔离、每帧指向/遮罩、音频为零、末帧900ms、旧会话和滚动外关闭全部语义，将原两按钮断言改为本合同精确控件。至少新增三个参数化回归：两模式手动全程与重复旧next/预算不前进；真perform帧暂停/早到迟到倒退（含1000→早到1100→1050的小幅倒退）/旧clock/继续900ms/旧play与pause/末帧主动暂停；关闭跨控制有效与重播跨会话旧事件拒绝。扩原前台预算case的demo-auto/demo-paused与hide不续播。

实际bundle共享cache原clear→reprepare矩阵的demo需显式play以取timer，保留所有旧断言，新增旧页next/play/pause作为首次入口：clear→新准备→freshPeer真实预算启动后旧事件零写回/零导航，不干扰新页和其唯一预算timer；重复旧timer仍无效。隔离Page harness不能代替这个用例。修改范围Page三件套/两个测试文件、审核说明及文档，规则/投影/真人播放器/库/pub/存储/邀请/路由不改。

执行npm run check，记录有效75摘要/42产物及预算，预期仅小店JS/WXML/WXSS改变/旧39逐字保持，库/pub/原音频不变。精确实现由fresh独立评审，修复再复评后按既有授权PR/CI/合入、同步主树并官方CLI内部预览。两树45旧件及全部历史保留。320/375小屏/大字/读屏/原生滚动/动效及家庭理解/复玩、双端分享、不同具名真人精确来源/权利/适龄签收和平台发布仍待；原UI/资源STOP、AppID禁读/禁复制/禁覆盖、无upload/release/自动化及长期规模目标保持，整体未完成。
