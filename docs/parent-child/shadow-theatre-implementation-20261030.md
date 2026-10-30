# 影子小剧场：实施与证据

2026-10-30 22:00更新。完整六款产品目标尚未完成；本轮代码Astra R1限定通过，四项已同步，375标准C1/C3有限原生已取得、待独立核证。当前运行e5c14f4。新产品e5c14f41604e23a0930f3aba21144b72a0522dbb，准确base f72e5a76849c701bfab97c45836d8136f18762d3；净差异仅影子play.wxml/wxss及既有页面测试三文件。无push/合入/发布。

## 方案与会话继任

[具体方案V2](shadow-theatre-concrete-proposal-20261030.md)继承[场景brief](shadow-theatre-scene-brief-20261030.md)和旧影幕。新方案角色01a18cfc-b96a-71b0-9617-d6221725d7ed，继任印书方案阶段，不fork长历史。R1 REQUEST_CHANGES_SCOPED指出恢复重放起点错、深度/旋转伪拖动预览和宽屏包装合同不全。r3真实模型输入分别修复：恢复接同关反例末态、拒绝缺值或未移动步骤；预览只取合法x动作；包装容纳幕/轨较宽者并各自居中。R2 APPROVE_CONCRETE_SCOPED后才实施。

当前冻结shadow-concrete-proposal-packet-r2.json，输入37态SHA5c8f82842f31684e5117fb7bf16d87949b9f7cd8687e681c7c2f4e72042e76d7；84套168图manifest SHAe67dac504e38c9be91a2db15a85e00a6d9968069c305c2f8d8287ddd468c818e。父线实看C4恢复240、C2真实预览320、584宽；独立R2实看7张并核全部绑定。合成稿与旧r1/r2保留各自版本，不代新原生。

方案报告：本机Documents/Codex/2026-10-30/shadow-theatre-concrete-review-20261030/outputs/shadow-theatre-concrete-review-r1/r2.md/json。新代码角色01a18d10-3bd3-7910-89d6-9e716f6030be继任印书代码阶段，仅审准确base/head及同步脚本；方案角色与Terra均idle后才创建，仍最多一活跃角色。

## 实际改动与保持合同

幕与横轨由镂空木支架/细横框连成装置，复用frame-1-0/1-2/2-1；新运行图片/字体/依赖为0。sp-theatre宽max(frameWidth,width)，内容中点居中，容纳窄屏多出的16px和宽屏552px轨。幕/支架各按frameWidth居中，rail保留原width及max-width但父层不夹窄；451/452/453及584合同见具体稿。

48×56把手内显示已有glyphWidth/glyphHeight/lamp及短字；固定物件没有新增把手。240完整标题按“影子/搭搭乐”换行，18/22正文与22标题不缩。状态说明去除过时固定高度；清理本款旧重复WXSS。新增11图统一随artError卸下，原生影面/目标/把手/左右按钮和简短恢复说明保留。

play.ts、模型、scene、presentation及共享runtime/时钟/预算/记录完全未改。横轨ID、事件、令牌、rect校验、轴坐标与提交/取消分工不改；没有新增可拖区域或fixed层。既有准备/读取/退出失败/静态休息沿原合同。设计规则与逐图来源见[DESIGN](shadow-theatre/DESIGN.md)；素材权利真人签收未取得。

## 工程检查与受控同步入口

单一Terra执行，父线读实际日志及净差异：shadow-theatre-targeted-r2.log 55/55，shadow-theatre-check-r2.log 1383/1383，0失败且exit0。官方WCC fresh1/reused16、WCSC fresh1/reused17均exit0，复用基线为已核print-workbench-build-r5.json。r1后只把静态休息模板断言从pending前移到实际REST观察点，产品未变；r2是最终测试依据。

shadow-theatre-build-r2.json/verification-r2.json输入992ff173b09ff5d678ad84423f72817b86abaac2721d32f7ee5c78360a56205a，220source/157dist。主包1,444,708B，影子298,286B，总3,900,363/4,194,304B，余293,941B；无新运行资源。

新增两项测试穿过实际WXML绑定：240至800宽、451/452/453分界包装容纳原轨；C3仅灯把手；C5旋转真实图标宽高互换；artError卸下全部11图片但保留真实控制/幕面。旧静态休息高度字符串断言不再固定过时设计，改为实际REST无幕内操作。测试不模拟CSS盒/原生hit或滚动。

sync-shadow-theatre.mjs preflight全220/157所有权符合当前运行b037，只计划2source+2dist四项替换，未apply。准确新头与源码hash、显式白名单、逐项旧文件备份、不可重复journal及全清单后验；两份project配置及其Git blob完全禁止访问，现有WIP/真实记录保留。独立代码关口未通过不得apply。

## 代码关口前的原生清单（以22:00增量更新覆盖已取得项）

新头未同步、未普通编译。后续须测实际根/字号/48×56、240双板与长页、320深度/长板旋转及C6、375 C1/C3与光路、451/453及584宽的实际rail/幕中点；横拖提交/取消、纵滑重测后的合法拖动提交、坏图/测量恢复、自然休息/后台/退出/旧输入分别取得证据。600px只是稿件画布，不能作为根高度。

旧影子图片只供视觉依据；印书/收纳/平衡的有限原生结论不转授此头。物理设备、用户视觉接受、家庭理解/趣味、具名内容/权利/适龄签收及公开发布仍开放，不提供新验收候选。


## 22:00 代码限定通过、四项同步与375原生

新独立代码R1 APPROVE_CODE_SCOPED，父线已读全文：准确三文件净差异与sync-shadow-theatre.mjs（SHAfdd7e5982cd48f8cec9e00d535df31dc97d9772ef8de3d35ca327fcd2a944a37）内无确认缺陷。原生待验不作通过；同步不是四文件原子事务，中断必须按journal及实际hash核对，不可删除标记盲重放。报告在本机Documents/Codex/2026-10-30/shadow-theatre-code-review-20261030/outputs/shadow-theatre-code-review-r1.md/json。方案/代码角色均idle后才恢复印书原生r3。

22:00前四项白名单apply，shadow-theatre-sync-r1.json complete=true、mismatches空、220source/157dist全匹配，四份旧文件备份，配置无访问。运行Git仍69aba662及受控覆盖，不宣称checkout已到新头。点普通编译图标后稳定首页，实际进入prepare/C1见新木支架与板形把手，才认新界面已出现。

shadow-theatre-native-review-packet-r1.json冻结20动作/20组原图与无缩放裁切，绑定e5c14f4与992ff173…，尚未独立原生审查。375×667 iPhone6/7/8/92%标准：2导航中间AX仍首页，3稳定prepare、4确认后C1。5横拖从第7到11格实际提交，右牌暗/左窗亮且下一关；6拖至轨下未提交，7真正整页滚动露“没放下，物件还在原位”与第11格。8纵滑后合法拖回10、9再到11均提交，10开光路11上滚见真实来源；没有只证明旧输入拒绝。

13 C3仅小灯把手/固定板说明；14灯第6到10格向右，投影向左、左牌全暗/右窗留亮。16稳定根Computed375×1360.360、font-size18、安全底padding0；这是带光路的完整普通流内容高度，不是603视口。17包装359×285.359、幕359/轨343；18轨实际343×80；19实际button hover48×56，Computed内容46×38+左右border1、垂直padding8/上下border1一致。15中间AX未含稳定Computed，20试选短字节点时实际已自然REST，不能认短字22字体测量。REST卸下场景、静态说明保灯板；自然恢复仍待。

完整240/320/451/453/584、短字22、坏图/测量失败恢复、后台退出与完整状态/真人仍未关闭。印书原生r3审查期间不另开并发角色；新影子原生角色须下一空闲槽再创建，不能用代码通过代签。
