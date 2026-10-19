# 小店：每份水果成为一拍表演

2026-10-19，基线main15e9fc56e117ecb1c1c0f9ca93ff61bcb11f2f11（#110）。用户把玩法/排版交主线，重点有趣好玩，复杂规划用Astra、允许分文件并行。Astra本地只读规划后固定本合同，精确提交须由另一fresh上下文独立方案审查再实施。本批不是原生听感/家庭喜好证明。

## 玩法及覆盖关系

当前9种配方仅映射3类CSS表演，1/2/3份苹果及两种混合比例没有结果区别。本批让每份对应一拍，依据订单counts固定先苹果、后草莓，不记录/暗示点选先后。完整序列预告、实际表演和声音共用同一beats：苹果1/2/3→○、○○、○○○；草莓1/2/3→△、△△、△△△；苹果1草莓1→○△，苹果2草莓1→○○△，苹果1草莓2→○△△。箭头/文字表达顺序，不只靠颜色。约定仅为原创假装造型，不是食物形状/营养/教育效果主张。

名义拍间隔900ms，首拍立即；准时执行时每拍完整900ms、总900/1800/2700ms。发生回调延迟时按下述期限策略缩短迟到拍的可用时段，不承诺实时精度或延迟后仍每拍满900ms。每拍只演圆或尖的一次有限动作≤650ms；重复形状也逐拍响应，不能只把旧动作拉长。真实收到一位即可主动点它演，正在演的原角色按钮变“停一下”，停止/结束后可再点重演；点另一已收到客人会终止旧段、从头演新段。全页一个run、不排队、不循环、不自动开演；另一位可继续选盘、装盘、取回和送出。

保留两位角色、全部原9配方/81对、3类造型名称/静态结果、主动交接与逐客收到、改单/换人/原单再做、帮助/示范/预算及匿名离线。本合同明确替换cafe-play-feedback-design中的“份数不影响表演时长”“整体≤1200ms”“无新增JS表演时钟/音频”条款；其他行为保持，旧合同留作历史。没有新入口、题数/知识、奖励/库存、作品保存、身份/权限/网络或分享协议。

## 固定纯接口和文件责任

cafe.ts/CafeState/CafeAction/reduceCafe完全不改。cafe-play.ts增量导出：

```ts
export type CafeShape = 'round' | 'roof';
export interface CafeBeat { readonly key: string; readonly food: FoodId; readonly shape: CafeShape }
export function cafeBeats(counts: Counts): readonly CafeBeat[];
```

CafeGuestPlay增加beats；trick/title/symbols/posture/canPerform原语义保持，页面完整预告和表演只用beats，不用旧symbols推时长。输入是现有合法订单，空单[]；先apple0/1/2再strawberry0/1/2，key单内唯一；投影不改输入、无时间/随机/存储，与点选路径、盘/选择/帮助无关。canPerform仍仅cook/served且真实received，不从matched推断。

共享MotionAudioOptions仅增加backgroundMelody?:boolean，默认true完全保持原动作火车。false的start仍建立会话、做原清理/异常/旧run隔离，但不创建底乐context；beat继续使用原单一非循环effect。小店传false，圆拍映射wave.wav(0.36s)，尖拍映射clap.wav(0.24s)；不播melody，不新加或改WAV/生成器/权利清单，音频仍129776 bytes≤128KiB。原音量、obeyMuteSwitch及异常隔离保持，实际可辨识/听感未验。

评审通过后可分文件并行：Sol A独占cafe-play.ts与family-cafe-play.test.ts；Sol B独占motion-audio.ts与family-motion-audio.test.ts。父线独占cafe Page三件、family-pages.test.mjs、审核脚本和共享文档/整合/交付。不得跨文件写或自行提交/推送。没有新增manifest文件；共享audio变化会改变team.js字节，不能声称它逐字不变。

## 页面、身份和有限时序

Page新增一个_performTimer和单调perform run，与原cafeToken/clockRun/demoRun分离；临时performance含run、guest、复制的beats、index、startedAt，另有观察时间/音频run快照（不入CafeState或存储）。data.performRun镜像当前表演epoch，即使idle也递增；原角色按钮无论perform或stop-perform都带cafeToken、performRun、guest。

1. 启动先visible→clearEpoch/playReady→clock→cafeToken→performRun→play/非示范→guest白名单→真实received。合法启动先终止旧run，再建立单调新run，复制beats、立即显示第0拍及其轻音，启动唯一900ms interval。开始、主动停止/切客轮换cafeToken；普通拍点和自然结束不换cafeToken，不能吞另一客连续增减。
2. stop-perform还要求当前performance.run/guest匹配。停止先失效perform run/audioOptionEpoch及音频快照，再清timer、注销该run中断监听、stop音频，清目标表演cue并恢复静态造型/预告；订单/盘/回执/帮助保持。自然结束同样递增performRun，使旧表演/停止控件失效，但普通食物事件继续有效。重复无效动作不新建run。
3. 每次interval先核captured run/visible，再核clearEpoch/playReady，再clock，最后复核run/play/非示范/目标仍received。rest/clear不能先闪一拍或响一声再清。令elapsed=now-startedAt、expected=floor(elapsed/900)：首个可执行回调若elapsed≥beats.length*900则停止，不再发拍；expected===index+1才推进一次，expected===index只观察不推进，expected>index+1（完整漏拍）或now<上次观察时间则停止。迟到但没漏整拍时可显示当前应在的拍，其停留可能少于900ms；不重置startedAt或延后名义期限，不补发多拍/多声。JS无法执行期间不声称在精确墙钟期限清屏，首个可执行回调才停止；非循环轻音自行结束。明确两拍0→1000ms显示第2拍；若下次回调1800ms则停（末拍800ms），若1900ms才执行则1900ms停；两拍0→1900ms直接停不演第2拍，三拍0→1900ms漏完整一拍也直接停。原正常900/1800/2700ms回归保留，不用audio/onEnded/animationend推进。
4. 同期另一客select/add/remove/serveGuest、help和拿回另一客不停止当前run，包括cook→served。board必须显式保留performance，普通cue与表演姿态分开；每拍只更新目标角色非交互子节点，以拍身份更新，不重建角色button/整桌/盘/水果按钮，非目标cue不重演。
5. 正在演的客人takeBack以及commit/start/editOrder/swap、进入/退出、示范开关、hide/unload、预算rest、clear/playReady失效都先停止，才改变状态。hide/show和导航失败仅恢复静态作品；rest/clear/unload依旧清作品。所有会到childBudget的入口（原1000ms预算timer、示范timer、表演timer、交互、onHide的clock(true)）统一在clock内部先核clearEpoch/playReady；失效只清页面/全部timer/声音/监听和交互身份，不调用childBudget、不重建或写回被清存储，也不在旧timer中自动导航/恢复。后续真实onShow按原准备流程处理。onShow中先检查准备状态再预算结算，onHide/onUnload重复清理不写回；cafeAction在clock返回后复核可见性，不能继续处理被清页事件。这是本批对旧预算入口守卫的必要修复，不改childBudget及共享存储schema。
6. 独立14×900ms示范保留原帧/末帧停留，只显示静态完整序列，无音频、真实表演或奖励。原前台点单/阅读/观察/示范/播放全部计同一childBudget，不新设免计时区间。原连续add/remove的cafeToken语义、拒绝旧事件和全部退出失败恢复保持。

## 声音偏好及降级

右上角原“两个人·一个手机”文字处放声音开/关按钮，guide/play可用、rest隐藏；同机角色含义保留于说明。复用soundEnabled与patchState，不增schema。默认关；已有true也只在主动点客人时发声。开关本身、进入页面、送餐、示范不发声；说明为游戏屋共用的本机声音设置。

run启动时记录本段可发声快照；关声音立即停止/销毁context、清快照，视觉继续；同run再开也不能半途插入声音，只下次主动表演生效。保存失败本页选择继续有效，明确提示“本次可用，下次可能需重开声音”，onShow按实际存储重读，不承诺已保存。

创建/属性/play/error/setInnerAudioOption失败只使本run静音到底，视觉继续，提示“声音暂不可用，可以继续看图玩”；不按每拍重试，下次主动表演才重试。选项迟到fail校验show身份、perform run、audioOptionEpoch和声音快照；旧context/回调不能停新run。音频中断停止整段，提示主动从头再演，不自动恢复；按run注册/注销并闭包核身份，旧监听不能停新run。原生回调不驱动视觉进度或启动播放。WAV/权利清单仍未具名真人审核，原生静音/中断/播放和听感待实证。

## 视图与验证交付

每客原trick-card就地呈现1–3个beats（稳定beat.key）、当前拍静态边框/文字及共n拍，角色按钮开演/停一下互换但节点与focus身份不重建。received静态完整造型与播放单拍形状区分；原声明/帮助/功能保留。无新全局表演工具栏；说明清楚先苹果再草莓及一份一拍，避免声称点选顺序是节目顺序。标题/符号允许换行，小屏2列仍至少48px按钮；运动仅目标角色有限子节点，减少动态明确选择器优先级足够，保留静态当前形状/拍标记/完整预告，无通配符或动画控制回调。

验证9条显式期望序列互异、81对/双角色/不同点选路径、输入不变与空单；音频默认旧模式、false无底乐/每拍一个effect、旧error/cleanup异常和mute→unmute本run不恢复。真实Page/WXML验证1/2/3拍正常时长、重复/混合、单客先演/停/换客/重演、另一客编辑与送达不中断/当前拿回停、全部订单/回执保持、稳定按钮与非目标cue。fake clock覆盖上述0→1000→1800/1900与漏整拍、提前/倒退、旧run/token/stop、自然结束不吞另一客增减、预算下一拍前到期；clear/playReady分别覆盖预算timer先于表演回调、示范timer先执行、clear后hide和unload、旧回调重复执行仍不重建存储，以及正常hide/show/demo/退出失败与声音偏好/写失败/创建和选项失败/中断/旧监听。已有fixture诊断实际复现clear后budget-timer与hide会重建状态，保存cafe-rhythm-clear-boundary-before.json；不是用户本机数据操作。更新旧“无表演timer”“1200ms整体”断言为真实单run与新边界，不删其余旧保障，不增镜像CSS布局单测。

受影响定向及npm run check、packet/review，库/pub/规则/音频资产保持rev91/v58。74manifest实际摘要覆盖、实际42dist≤1.5MiB：共享audio现在同时被cafe/team使用，既有mini-bundle的splitting:true额外抽出一个shared音频chunk（本批1546 bytes），不是新增源模块/资产；允许cafe JS/WXML/WXSS与team.js四件改变、新增这一件生成chunk，其余37逐字保持。实际缓存/共享构建验证需包含此chunk，两树各44旧件保留。精确实现fresh独立审查、修复复评后按授权PR/双CI合入、主树同步、官方CLI open/preview内部产码。AppID不直接读取/哈希/复制/覆盖/提交，历史工作树/分支保留。原UI/资源STOP保持，无upload/release；原生小屏/音画同步/静音/中断/读屏/减少动态、家庭是否理解且愿意再来、双端分享、不同具名真人精确摘要签收和平台发布均未验，不据绿灯上调60分。长期目标未完成，不创建自动化。
