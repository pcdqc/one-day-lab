# 收纳B原生遮挡：渲染修正方案

方案基线为f1a65fbe0fc43d6aa88eb5ac18fe6de69f69b9f0。独立“Astra 收纳窗边出发角具体方案审查”已给APPROVE_RENDER_REPAIR_SCOPED，报告render-repair-design-review-r0.md/json；下列路线已获限定实施通过，已实施于701bab92511be7fa78c89014eede660bbf461502，独立代码限定通过并已受控同步，原生复验正在进行。它只替代V2的Canvas专属条目，不替换已批准视觉/规则。

## 已有证据

NATIVE-OBS-L2-01：实际Canvas格线与不透明正式色块遮住DOM照片/底名。原生检查器临时display:none后Canvas标记消失、照片底名出现，支持限定遮挡诊断；恢复后的实时观察已有，但首个保存帧误到休息页，不充当独立反向证据。详见native记录、native-occlusion-proof-r1.json及独立diagnostic-r4。

随后同一活跃L2的两个单变量试验：Canvas自身z-index:0实际生效但仍见色块、无照片；撤销后美术父层transform:translateZ(0)实际生效也无改善。分别见native-l2-canvas-z0-trial-r2.png、native-l2-art-composite-trial.png。第一次z0-trial.png未成功添加属性，排除干预证据。未据此认定平台内部机制，未把试验CSS写进产品。

撤销transform时编辑焦点未成立，BackSpace误删临时art-tiles节点；super+z未恢复。通过游戏已有“使用点按格位图”→“显示箱体画面”重建该条件分支，当前Canvas及art-tiles均重新挂载、无临时style，正式格位仍为下排盒/书/杯，筒仍桌面。未清记录、编译或改预算。native-l2-all-trial-styles-cleared.png实际拍到误删阶段，排除恢复成功证据；后补重建证据另存。

## 选择原则与建议

不要继续随机叠加z-index/合成提示；不永久隐藏仍在绘制的Canvas，也不增加图片load确认、异步输入锁或等待全部图片后切渲染器。模型仍是唯一事实来源，图片加载与否不影响操作。

建议在**收纳这一款静态等格玩具**中统一为已有view/image渲染路径，消除Canvas与DOM同时拥有正式物件外观的双重绘制。它是V2“保留原Canvas绘制协议”条目的实质变更，须先获本次独立方案复审；不是以旧批准直接实施。其余五款渲染不动。

具体边界：

- 正常模式的底纹/框→非交互格线→正式矩形套托和真实名称→独立照片→模型扫掠/障碍线/选中→未确认ghost→透明事件面。全部同一view合成体系，矩形、旋转、出口、preview与layout来源沿用V2；不复制玩法状态。
- 以现有native矩形实体路径作为无图基座：每件始终有占地边界、真名和可辨填充，照片覆盖于其内；失败只移除对应装饰。不能只剩文字或令透明PNG改变占地。
- 点按格位图继续是明确用户选择的无美术表示，仍有名字/空格/选中/预览/原因；正常模式无需Canvas成功才能显示。原“Canvas失败/重试”内部状态及对外入口应随依赖的实际移除一起收敛，不能留下无效重试按钮。
- 删除收纳Canvas节点、初始化/绘制及其专属确认/失败状态，不保留空画布或后台重复绘制。保留页面可见性、epoch、session、token、导航、真实预算/休息机制；不借机改生命周期规则。原canvas代际不能被机械改名为不存在的异步渲染代际；拖动geometry/measureGeneration和packingBoard测量独立保留，布局提交后再测、旧回调仍作废。
- 不新增异步装饰加载准入。artError仍验证page/epoch/销毁/素材身份；不操作玩法、导航或预算。正文18/22px、48px触点、270/336平面上限和窄屏预算不变。

备选是把照片绘入Canvas，会引入图片异步缓存、身份与重绘恢复，并需解决独立反馈在图上方的第二条合成路径；对最多六个静态物件收益不足，不优先。cover-view/cover-image也需要另核平台限制，不以未经验证的组件替换充当修复。

## 实施与验收门槛

复审通过后按批准边界改Page模板/样式/TS及相关测试，规则模型不改。删去确实不再适用的Canvas故障注入期待，但不能删除对应页面恢复、测量、导航、epoch或真实预算约束的检查；把它们绑定仍存在的异步/状态边界。定向页面与模型检查、完整check、官方WCC/WCSC和精确base/head独立代码复评后，才按白名单同步运行目录。

原生至少：L1空/正式/有效无效预览/取消；L2筒转向并正式确认；L6阻挡线、空通道、两份/返回/改装/历史；375标准、320大字、240窄屏；单件/背景/框图片失败；点按末端、拖动/滚动/窗口测量与后台/自然休息后的下一动作。正式照片、占地边框与反馈须同屏共存，不能只拍初始空箱。用户视觉接受、物理设备/家庭观察和内容权利适龄签收仍不由工程检查替代。

两份project配置保持完全不读/hash/复制/写/暂存，原WIP不覆盖，无提交推送/发布权限扩展。当前产品目标active，不提供新的验收候选。

## 实施与工程证据（原生复验进行中）

收纳Page已移除Canvas节点/scene依赖、初始化、ctx/ready/error和失去作用的重试入口；正式实体只走一组view，照片、真名、填充与占地边界同在，格线在实体下方。无图/native及floor失败使用较深网格；选中/扫掠/阻挡/ghost继续使用真实模型投影和独立事件面。

原releaseCanvas的测量清理职责改为invalidateGeometry，原调用点保留；拖动入口在render的setData提交回调后测量，提交回调先核页面可见/销毁、session/epoch和测量代际，测量回调继续校验身份并用coordinatePermit拒绝读取未知/真实休息。没有新增图片load锁，没有改规则或共享运行时/记录协议。

实际模板挂载遍历替换Canvas挂载模拟；九种拖动退出后继续真实点按仍有实体/真名/反馈断言。保留读失败、导航/跨Page/epoch与计时检查；将已消失的Canvas故障注入迁移至仍存在的布局提交/测量：A→scroll/resize/native/hide/clear→B→A迟到、提交延迟遇hide、测量失败后下一真实动作，以及全部装饰失败后的旋转确认与来回切换。模型Canvas字体用例因scene移除而删除，实际view的18/22样式及后续原生可读性承担该约束，不保留空函数骗旧断言。

最新定向57/57、完整check1370/1370；官方WCC新1/复用16、WCSC新1/复用17，均退出0。输入3872e048974db04fb4becbb599ff63541791811b6ec15b3e34f15c0a282a83a8，216输入、153产物；主包1,444,708B、收纳595,073B、总3,837,954B，余356,350B。日志render-repair-targeted-r3.log、render-repair-check-r1.log、render-repair-compile-r1.log，build/verification-r1.json。仅静态/模拟工程证据，未关闭原生遮挡或旧偶发输入事故。

r0定向最初18失败中17项为跨VM数组原型比较、1项为测试在navBusy时选物件，均修正实际测试迁移；r1剩余一项为拖动开启时试图点本应禁用的模式切换，改为用户可达的先取消再切换。失败日志保留，不放宽产品准入。父线自查追踪valid→sync→apply→render、startClock/onHide、旧布局/测量及artError，未修改这些合同的业务结果；平台绘制、物理设备与用户接受仍待实际证据。修正后精确base/head独立代码审查已限定通过；原生矩阵尚未通过。

实施提交701bab92511be7fa78c89014eede660bbf461502，代码复审新建“Astra 收纳统一图层代码审查”（01a18904-08bd-7bc1-9fb8-008dfa46f75b，gpt-6-astra），接续旧代码角色01a18892-3744-7182-b398-990d196cfff8。新范围进入渲染实现阶段，未fork旧历史、不转授旧静态通过。代码base为f1a65fb，方案角色仍是同款短范围复审的01a18825。该新角色已针对准确base/head给出APPROVE_SCOPED、零发现，报告render-repair-code-review-r0.md/json；仅准入已授权受控同步与原生复验，不代表合入或新验收候选通过。

受控同步已完成7项：3 source、3 dist及已退役scene源文件移除，移除前核原hash并备份。预检全部旧输入/产物与前一清单一致；同步后216输入和153产物匹配本轮清单，退役scene不再存在。脚本sync-render-repair.mjs仅显式play白名单，排除两份配置；结果render-repair-sync-r1.json。原生普通编译后已实际进入首页及新版收纳准备页，当前遵守真实休息等待，不重置记录/预算。新渲染的正式物件与交互仍待后续真实动作证明。

## 原生复评与RR-NATIVE-01修正中

新代码角色实际看完17张新版选定原图及动作，render-repair-native-review-r1.md/json为REQUEST_CHANGES_SCOPED：限定确认L2正式图层与旋转合盖、L6阻挡共现，另列P2 RR-NATIVE-01：越界ghost内部长状态文案被正确的board几何裁切连带裁掉。它是既有布局被新证据揭示，并非已证明去Canvas引入；外部真名、未放下与原因完整，非法确认仍被拒。

当前最小修正保留preview原始位置/尺寸/旋转、图片/虚线与裁切，移除ghost内部重复长标签及其文字样式，完整说明继续由现有箱外工作台的选中真名+workFeedback承担。不缩18/22px、不省略状态、不扩大占地/放开裁切，不新增图片准入或状态对象。实际WXML新增240/320大字的L1右越界、单格有效、L2竖越界与横有效检查，核完整外部状态、确认禁用/可取消及取消后正式布局不变。工程验证与新head独立代码复评已限定通过；文字修正已受控同步，修正后原生复验仍进行中。

RR-NATIVE-01本轮页面定向55/55、完整check1371/1371通过；与前轮57项合并定向的范围不同，55为仅Page文件，规则未改并由完整check覆盖。官方WCC/WCSC各新1/分别复用16、17且退出0；输入5cccb420859313b1a934337af1b84d6d229c298bf15583db92f5b35d80a19178，总包3,837,794B、余356,510B。日志targeted-r4/check-r2/compile-r2及build/verification-r2.json。父线核实际净差异仅删除内部文字/样式、添加真实模板回归，现有外部说明/几何/准入保持；静态证据不能替代修正后原生复验。

文字修正产品提交6f72f3d22f4d518a045c31b1584aff81407bf809，base/merge-base为701bab92511be7fa78c89014eede660bbf461502。独立代码角色同范围r2已APPROVE_SCOPED，无新增P1/P2；RR-NATIVE-01为IMPLEMENTATION_APPROVED_NATIVE_PENDING，报告render-repair-code-review-r2.md/json，不是原生视觉关闭或新候选批准。其已实看701旧版三张自然休息补证，明确排除首次调用仅滚动，限定接受其后球/盒取出、第一委托及返回快照。

新修正按4项显式白名单同步（source/dist各WXML/WXSS），全部216输入/153产物匹配，mismatches空；备份与preview-copy-sync-r1.json保留，不读取两份配置。原生普通编译实际加载首页，再切换已有240×600设备并进入收纳准备页，应用大字保持。此设备切换重载不充当onResize证据；真实休息仍在，未修改预算/时钟/记录。新头活跃预览及完整矩阵仍待，后续原生动作另记preview-copy-native-actions-r1.json，不能与701证据混算。


后续原生结果：6f72的240/320大字指定裁切反例，已由新Astra原生验收角色01a1895e-cfd1-7053-a54f-a716f1a2caeb重新看16张packet图及P3图、核冻结103条动作，packing-native-acceptance-review-r0为APPROVE_SCOPED，RR-NATIVE-01为CLOSED_SCOPED_240_320_COUNTEREXAMPLES。旧混合动作日志已保留归档并校正映射，独立核对通过；不得用旧混合文件的顶层版本解释后续动作。375/同版L6及完整矩阵仍未通过。

次级按钮P3仅给.pb-secondary的直接button加align-self:flex-start，保留两列、18/22px、至少48px与完整原因；只避免左侧随右侧说明拉高，不缩短整行或改流程。完整check1371/1371及受影响官方WCC/WCSC各新1通过；input fb3349f19adf193d769c9f2869e01a78f906f721bbbbfa5a2d23deb693293264，216输入/153产物，总包3,837,838B，余356,466B，日志check-r3/compile-r3及build/verification-r3.json。尚未提交/独立代码复评/同步或原生验证，运行版仍6f72。

P3后续身份：d685d150ca96474db97969d2c53f69601454c3bb，独立代码复评packing-secondary-code-review-r1限定通过；2项source/dist样式白名单已同步，全清单匹配、备份保留。原生实际编译首页后240大字准备页继续真实休息，P3对齐仍待自然恢复。375 L1预览/取消的6f72补证见native文档及375-partial-r1，不作P3对齐证明。

后续已验：packing-secondary-native-review-r2限定关闭240大字辅助按钮P3，含实际尺寸推导、完整原因和取消选择保书→撤销空板。packing-l6-native-review-r3限定接受同版240大字替代B、盒前一格空通道、双任务顺序通过与两次返回恢复；6图/hash和105条冻结动作保留。随后r4实看1张实际改装图并核122条冻结动作，限定接受双通过→收回书清两份当前通过/保曾完成→撤销恢复B但仍需重试的语义闭环；撤销只接受AX后态，独立归档像素仍缺。旧误名edit帧仍按休息排除。完整原生/真机/用户与签收仍不通过；不以这些限定闭环宣布整产品完成。
