# 小店：首次说明对应实际主玩法

基线 main c50bcb125bddca1986c9853b237dc5b1c1c94541（#119），rev94/v59。用户授权主线排版和推进，优先少阅读、容易上手、有趣。当前已完成441项检查、精确独立复评及双CI；无变化不重跑。

## 根因与本批结果

源码确认：guide主按钮begin-create进入共同创作，但标题/最前两mode选择/说明讲的是点单装送；guide的demo仍因duetOpen=false选择shop16/20帧。因此首次看示范所学的操作与主要开始按钮不同。不是已验证的原生显示问题或家庭反馈。

本批让首段仅介绍共同创作：短标题/一句说明、明确标为示例的三种两客水果组合和对应原创几何造型，接“来搭一个”和“看搭造型示范”。三图是静态非交互示例，数据从既有cafeDuetFrames/duetPicture派生，两圆/混合/两尖对应现有三造型，不写玩家订单、真实结果、演出、音频或存储。

其下独立“也可以点单，交给伙伴做”区域，保留picture/mystery两模式、角色选择、原begin、数量图示/步骤及明确命名的“看点单示范”。主创作不需要先选模式或读该区域；旧模式仍影响后续实际交接装送。无折叠状态、第三CafeMode、额外开始门槛或自动播放。原begin/role/mode/demo事件继续有效，顺序调整不伪造新游戏或内容数。

## 示例和示范身份

静态三示例各为兔/熊一份：苹果/苹果、苹果/草莓、草莓/草莓。每张标两客水果与造型名称；圆/尖来自既有CSS几何，无复制第三方素材、新资源或效果声。正常流、可换行，三列minmax(0,1fr)，画布局部固定大小不限制文字高度。示例非按钮且无事件；名称/归属可读，装饰aria-hidden。不许把预置示例说成玩家已选作品。

新增demo-create事件仅在guide并通过原visible→clearEpoch/playReady→budget→cafeToken后调用openDemo的显式duet请求。Page.openDemo可接可选'duet'请求，仅guide允许；正常demo仍沿既有duetOpen/当前模式派生。打开后demoKind固定，重播/下一步/暂停/关闭只按既有session/controlEpoch/clockRun，不因guide的duetOpen=false或模式而退回shop。旧排队demo-create在播放/交接/装盘/served或示范覆盖层均不能切种类或重启。开guide共同示范不打开真实duetOpen、不切玩家view/订单/角色/模式/草图/actual状态。

新入口同样默认静态九步，连看/暂停/下一步/从头/关闭及900ms逻辑保持；始终静音，无真实表演timer或玩家写入。关闭留在guide、不自动开始；下一次主动begin-create才进入空桌。旧guide点单示范仍按picture16/mystery20，真实共同舞台demo仍九步。hide/退出/休息/clear/准备撤销及卸载保持原清理，不复活。

## 验证与交付

主线改Page/WXML/WXSS、必要Page和真实共享bundle测试、审核说明/共享文档；无新纯规则或知识库导入。两项高价值Page回归可覆盖：两模式下首段正确示例/主要按钮/匹配九步示范，重播保持kind、静音隔离、关闭再手动开始；guide与不同play阶段的旧/伪造demo-create拒绝，后台/预算与原16/20保持。扩真实shared cache矩阵，以guide共同示范新入口/其控制或时钟作clear→reprepare→freshPeer后的首次旧入口，零写回、零导航、不抢新预算。复用旧回归而非复制计时器全套。

方案精确提交fresh独立评审后实施。相关定向、npm run check、family:packet/review，核76摘要、42dist、1.5MiB和实际变化图；库/pub/音频rev94/v59不变，两树45旧件保留。精确实现fresh独立审查、必要修复复评后按既有授权PR/双CI合入并官方CLI内部预览。AppID禁直接读/哈希/复制/覆盖/提交，原UI/资源STOP，无upload/release/自动化。

原生小屏/大字/读屏/三图可辨认、首次是否不读旧模式区域就能开始、能否从示范对应真实选份/换水果、家庭主动复玩、双端分享、不同具名真人精确签收及平台仍待；不得把模板顺序检查当实际首屏高度/显示或家庭趣味证明。整体与长期规模目标保持未完成。

## #120交付后的模式位置补记

源码补核并由原独立评审者确认P3：下移后的guide点单区域选mode仍沿旧scroll callback回顶。修复合同仅去掉mode回顶，保合法值/同值拒绝/token/board与其他分支；begin/begin-create/阶段切换原回顶保留。既有Page回归须实际切picture→mystery→picture，每次flush setData render队列后无scroll调用，真实开始仍scrollTop0。无新状态/模式/权限；精确修复复评、完整检查和交付见acceptance-cafe-mode-position.md及本机回执。旧交付与评审记录不抹除。
