# 水果点心店：随时回看的三张物件图卡

增量范围说明：snack-scoop-design.md在原果泥第三图保留点杯替代，补静态举勺路径及短说明，无新图卡入口或播放器。原help临时状态、玩家隔离/预算/旧回调等合同继续适用；新勺原生与家庭理解另验。

2026-10-20，基线main1a702f1852cb30b8beb1d129a2dc5049f4a8fb46（#128），分支codex/snack-onboarding。用户曾要求怎么玩说明、减少阅读负担并由主线决定排版；Astra实际只读四份点心设计、Page三件、规则/几何和Page/cache，建议自愿静态图卡，不移植cafe/team播放器。当前源码没有可重复的拿串/移动/松手图示，这是实现缺口，不是家庭已经不会玩的证据。本合同精确提交经fresh独立方案审查后才实施，精确实现另fresh独立代码审查/必要修复复评，再按授权PR/双CI/官方内部预览。

## 交互和画面

首次仍直达空台，不设说明前置页。所有play阶段同一位置“☝ 怎么玩”，正在拖动时disabled且handler同样拒绝；rest不展示。打开面板三个短标签直接切换“放水果 / 举水果串 / 压花纹果泥”，可任意选，不要求顺序、看完或记录学会；底部始终“回去玩”。每次打开按当前阶段定位：editing→basics，making→mash，其余按method选skewer或mash；不保存阅读进度。

每张纵向三个静态小场景，物件沿现有原创CSS轮廓/花纹，不引入图片/声音/播放器。实际接触点、路径指向和松手前后变化不能只用emoji+段落替代；短字每格一句，图卡明示“图示”，每场景一次简洁ARIA描述、装饰隐藏。标签与返回在面板之外保持可达，内容用单个scroll-view滚动；帮助时根页100vh flex列/box-sizing，topbar和底部固定占位、内容min-height:0，避免小屏横排邮票。实际原生尺寸/读屏/滚动待验。

1. basics：与正式界面一致的苹果/草莓触点、三格台；接触圆点落水果按钮、箭头到台上实际水果。两种工具并列与串/杯对应，标“选一种”；成品→“送给兔子”样式示意→兔子手边。短标“点水果 / 选做法 / 送给兔子”。图示中的按钮外观是只读view，不绑定玩家事件。
2. skewer：同一兔子及同一苹果草莓两颗串的三场景。拿住：指示手接触串，两颗仍在；移到嘴边：路径指向取食端第一颗的中心，第一颗进嘴边虚线圈，手仍接触，两颗不提前减少、兔子朝向串；松手：手与串分离，苹果消失，剩草莓的串回手边。短标“拿住 / 移到嘴边 / 松手吃一颗”；另以只读“尝一口”示意说明轻点替代，不强制拖准。
3. mash：两份例子先草莓再苹果，接触圆点分别落具体整果，整果→果肉/新增籽纹再圈纹，成杯从左到右草莓/苹果；主动送出与点杯示意，杯量下降但全部纹带保留，兔子两翼胡子同样完整草莓/苹果。短标“点水果压 / 送给兔子 / 点杯尝”。不能画成点碗一次压完、先吃掉某种纹带或顺序镜像。

## 展示状态与不变量

只新增临时data.help:null|'basics'|'skewer'|'mash'，固定示例不读取玩家recipe或改玩家board；无新业务状态、纯模块、持久化、权限、网络、音频、计时器、动画回调、贴纸或内容库变化。图片使用独立静态结构，可复用现有CSS零件，但不使用真实snack-scene/drag-surface/on-stick/mouth-target选择器，避免测量图示。减少动态仍呈现全部信息。

开关/切卡共用现有snackToken和_renderedToken，不造helpRun。专用helpAction入口按visible→clearEpoch/playReady→当前已渲染token→clock→重核view/token顺序；只识别open/tab/close，非法tab/同tab/当前help状态不符不推进。有效切换轮token并等待setData确认；观察图卡计原活动预算，到期仍清作品并休息。首次旧事件不能借clock写新会话预算。

模板help打开时只挂图示，业务控件不在操作/读屏树；业务handler显式拒绝help中的非exit动作，dragStart/dragCurrent同样拒绝，不能只靠遮罩。topbar原回游戏屋在help仍有效。help打开前必须_drag为空且dragging=false，不能暂停/恢复半个手势；停放串可打开。helpAction不调用reducer。

打开/切卡/关闭保持玩家shop全部字段、当前dragX/Y和followX/Y，有限cue清空，关闭不重播压/送/尝。可复用publish(shop,'',-1,显式保留position)轮token，禁止用默认position意外归零。图示不显示/修改玩家实际花纹/胡子或减少口数，关闭后自然由原state投影保持。正常hide关闭help、按原合同保作品且拖动回手边，show不自动打开；rest/clear/撤销准备/unload清help并沿原合同清作品。退出失败恢复作品时help关闭。

异步假设→机制→不变量→失败与验证：旧query/render/end/tab可迟到→help隔离、同一现有token/show/clear、每次有效开关轮身份→图卡不代做代吃，旧回调不能侵入当前图卡/新手势或抢fresh预算→真实Page负探针与共享bundle/cache验证。不开新计时器，开图卡也不重置活动预算。

## 验证与交付

父线独占Page三件、共享tests/family-pages.test.mjs和tests/mini-bundle.test.mjs、scripts/family-review.mjs、文档与集成，无需再拆耦合页面。snack-shop.ts/snack-drag.ts及旧team/cafe/库/pub/音频保持；现有471有效检查不无变化重跑。

- 真实模板：首次空台可玩、五阶段同入口；三卡实际接触/路径/松手前后物件数量与花纹顺序，均只读，无真实业务绑定。任意卡立即返回、同卡不推进，半压/吃一口/空杯/停放串往返逐字段相等；零新音频/timer。
- 异步Page：活动手势拒绝打开；help中业务/drag及未渲染未来身份拒绝；开关前旧query/end/cancel/render、重复关闭/重开旧控件不能改变当前help/新手势。正常hide/show关闭help且无cue重播；预算到期清作品；两层导航失败不复活help。
- 真实共享cache：clear→重新准备→freshPeer后，分别旧open/tab/close/render/budget/hide/unload/两层导航失败为首回调，零额外写/导航，只有fresh预算timer存活；原三阶段/花纹/举串/旧入口所有回归保持。不以独立harness代替共享证明。
- 定向及完整npm run check、family:packet/review、实际82摘要/46产物/1.5MiB预算；预期只点心三产物变化、其余43含库chunk/音频逐字保持。两树各49旧件已备份，固定未签收包/历史前置增量，库rev99/v61与110知识208不同场景题112来源、100候选书56节选0全文保持，不假增版本或题数。

独立审查及双CI后授权合入/主树build与冻结一致，仅官方CLI open/preview；无upload/release/自动化。实际手机标签/返回固定可达、图示可辨/读屏/小屏/大字与家庭理解仍待，不把模板检查或CLI编译当真实体验；60分不凭工程上调。不同具名真人精确来源/权利/适龄签收、家庭/双端分享/平台与长期整体目标保持。原UI/资源STOP，不浏览器/桌面/CUA/CDP/账号连接器或旁路；不直接读/哈希/复制/覆盖/提交project.config.json，保留全部历史分支工作树与原件。
