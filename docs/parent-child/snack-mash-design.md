# 点心店：亲手压每份水果

后续花纹果泥/兔子小胡子以[花纹合同](snack-pattern-design.md)和[增量验收](acceptance-snack-pattern.md)为准：成杯按实际压序保留完整花纹，尝后胡子为真实口数的静态派生，串和原配方顺序保持。下文保留此前交付记录，不沿用旧成杯回recipe顺序的假设。

2026-10-20，基线main 6f5159bad62cae85da30d511070b57fd292d1159（#123）。Astra只读检查现有玩法后提出此增量：make(mash)目前直接ready，源码没有制作过程；这是体验机会，不是旧合同违约或家庭无聊的实测结论。旧完整制作/送出/逐口减少/空物/重做已交付，不能重复计新能力。独立方案评审通过后实施，精确代码仍须另一fresh上下文独立评审/修复复评。

## 新的可见过程

只改“压一压”，不加页面、配料、客人、奖励、模式或声音开关。放0–3份苹果/草莓、串起来、送兔子、逐口尝、换做法、旧游戏/邀请保持。约60秒一轮仅设计目标，无家庭耗时记录或效果主张。

放草莓、苹果、草莓→压一压→宽碗里三份实际水果。兔子扶碗，孩子可先点任意一份完整水果；先点中间苹果，只这份压成果肉，另外两份草莓仍完整可点，碗底只增加苹果颜色。每份一次即可，不连点计数、不长按、不等待；压过的果肉静态保留且不可重复操作。再点草莓只改变对应那一份，最后一份主动压下才形成成品果泥杯ready，随后沿既有主动送/尝流程。

触点在对应水果实物上，不加底部通用“压一下”按钮。已压果肉和未压整果在减少动态时仍有静态形状、配色与说明的区别；≤600ms局部CSS压扁仅补充手感，不驱动状态。兔子是扶碗/看本次被压位置，不提前吃、送或用通用开心表情替代。末次动作直接形成成品，与现有逻辑同步合同一致，无动画完成回调、timeout或新interval。

制作中也可“换个做法”回工作台，明确重新制作并保原配料、清压制进度。制作中锁定配料，不能边压边改变索引。按任意压序不改变recipe的原加入顺序，回去做串仍按原顺序。纯虚构屏幕玩具，不作真实制作/喂食、营养、适龄能力或教育建议。无新图片/音频/第三方素材，代码/CSS原创，匿名离线、不存儿童资料。

## 状态和投影

在现有SnackShopState追加pressedIndices:readonly number[]，phase新增making；没有作品持久化，不迁移存储schema。create为[]，make(skewer)继续ready/[]；make(mash)仅editing且1–3份进入making/[]。press(index,food)仅making、当前配料索引0–2且food匹配、该索引未压；追加一次唯一索引，最后一份时ready。pressedIndices最多三，不把重复食物混为同一份；没有消耗consumed，不能提前送或尝。ready/served/finished保持原业务，remake也允许making，回editing保recipe、method=null/consumed=0/pressedIndices=[]。非法/重复/旧动作保持原引用，不修改输入。

制作投影独立于进食remaining/fillPercent：makingPieces保原索引/食物/图标与pressed标志；makingColors只取已压份（索引作为key，真实对应其食物颜色）；makingPercent表示制作进度。ready/served的mashColors/fillPercent仍是原配料构成与剩余口数，不用制作进度冒充剩几口。making提示与ARIA明确“点一份水果压一压/已压X份/未压Y份”，没有吃完/剩几口/取食勺或成品标签。显式making模板分支；原非editing即成品、非served即吃完的隐式分支不能继续套用。

Page接受press时携带现有snackToken、index/food，先守当前显示/clearEpoch/playReady、预算、当前且已渲染token，再校当前phase/物件。与已有publish/渲染完成确认共用单token，不另起制作run/身份。cue只存当前实际被压位置，可在局部短动画及兔子视线中使用；正常hide/show清cue而保已压集合，show静态显示不自动压下一份。旧press、旧render回调、旧remake和旧退出失败不能作用新作品或恢复旧页。

making沿用同一活动预算；rest/clear/撤销准备/unload清作品/已压集合。clear后任何旧入口只局部清理、停自己timer，不能调用onShow/onHide→clock或写默认预算/抢freshPeer预算。现有kids入口与旧cafe均不扩修，原render/导航守卫保持；制作中退出失败当前会话可恢复半成品，失效失败回调零导航/回写。

## 验证、分工与交付

规则及纯测试可由一位6.1 Sol独占；父线独占Page四件、共享Page/cache测试、审核脚本及文档、冻结和整合。基线452有效检查不无变化重跑；改变后跑相关定向与规定完整npm run check。新阶段现有纯测试/实际split往返的make(mash)假设须迁移为真实压制后ready，不弱化原消费/顺序/空物/缓存断言。

1. 纯规则：三份先中间苹果，两个草莓仍未压；任意次序不改recipe，重复/索引错/food错/越阶段无变化；末次才ready，冻结输入保持。半成品remake清进度但保原顺序，原串行为保持；ready/served/finished全部旧消费投影与边界保持。
2. 真实Page/模板：当前已渲染未压水果控件，压一份只改那份与对应颜色，未完成前没有送出/尝/吃完/剩几口或取食勺；最后一份形成可送杯。保留旧dataset、未来逻辑身份、旧渲染回调作为负探针，不能从page.data制造下一步有效控件冒充渲染。半成品hide/show保pressed而无重播；制作中重做/退出失败可用，旧press不压新作品。至少有真实任意压序与同名水果索引例。
3. 真实mini-bundle共享模块/cache：加入making页作为旧页，clear→重新准备→freshPeer后，分别首旧press、旧budget、hide/unload、render完成和导航失败回调，零额外写/导航，fresh预算所有权保持；原新页作fresh与旧kids入口/旧cafe保护回归保持。不以独立Page harness当共享缓存证明。
4. 旧库/pub rev96/v60、109知识205题109来源、100作品55节选0全文保持，题/来源/书目不假增。不导入库、不改generated。实际manifest/产物/审核摘要重算；预期仍81输入/46产物，以实际构建为准，1.5MiB硬预算不变。源允许纯规则、新点心Page TS/WXML/WXSS、审核脚本；旧页面/协议/音频逐字保持。两树各49旧件保留；历史文档不全局替换数字。

检查、精确实现独立评审/必要修复复评和双CI后按既有授权合入并仅官方CLI open/preview交付；不upload/release，不创建自动化。实际原生辨识/小屏/读屏/减少动态、孩子能否自行发现并愿意再压一次、家庭/双端分享/不同具名真人精确权利/适龄签收/平台仍待。代码/测试/方案不证明喜欢，60分评价无新家庭证据不提高；原UI/资源STOP和AppID保护保持，总体与长期规模目标不缩减、不标完成。
