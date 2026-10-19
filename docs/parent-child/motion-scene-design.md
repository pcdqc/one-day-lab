# 动作火车：把编排、播放和补格放进同一件作品

2026-10-19，基线 main abb6189c78c2198c1526d2791ef6a23cacaa682e（#109）。用户授权主线排版和玩法打磨，重点有趣好玩。Astra 只读规划后由主线固定本合同，精确提交须经另一 fresh 上下文独立方案审查再实施；本文件不是原生显示或家庭趣味证据。

## 本批交付

当前 edit 是编辑卡，非 edit 换成装饰 station、两组 score 和独立 cue，作品与播放结果的联系较弱；装饰车头无限摆动也不响应所编动作。本批用一个常驻作品舞台串起“我选的动作成为车厢，轮到它就在台上显示，补对后缺的一节回到车里”。保留所有阶段、原按钮集合/归属/身份与纯规则，不新增入口、题、奖励、动作、素材、声音、计时器或业务状态。

范围为 team TS/WXML/WXSS、少量有意义的 Page 模板回归、审核说明和文档。TS 只增量修改 motionBoard 的纯派生；motion/audio/其他活动、播放和事件守卫、示范/音频/预算/存储/导航/分享/canonical 库与 rev91/v58 保持。两树各44旧件已在 pre-motion-scene-build 留存。真实 project.config.json 不读/哈希/复制/覆盖/提交。

## 舞台与阶段

!correct 内只有一个稳定 motion-workshop 根：一句当前行动 → 常驻大动作图与短标签 → 第一组作品车厢 → 第二组重复车厢；原操作放其后。每组有同宽小车头、连接杆和轮子，2/3节等分，不横移出屏或横向滚动。所有装饰无事件且 aria-hidden；车厢外壳不绑定 tap、不嵌套按钮。

| 阶段 | 大图及作品 |
| --- | --- |
| edit | 第一组为原2/3个编辑按钮，保留 actor/位置；空位＋、已填动作。选中位有边框与“正在选”，可读标签含第几节、谁选、动作/空位及更换语义。大图显示当前编辑位，短标签含第n节。第二组隐藏，不伪造待填空位。 |
| playing | 两组均来自原 motionFrame，只有 cursor 对应的一个车厢带静态当前位置标记；大图显示对应动作与全局第n/4或6拍。 |
| paused | 保留当前图、拍号和车厢标记，全部动效停止。下一拍为静态观察，不自动发声/播放。 |
| finished | 两组作品完整，末拍标记可留；大图为到站图/文案，不再动。原补格/换人保持。 |
| challenge / wrong | 大图只显示？和补第n节；第一组原样，第二组原规则固定缺口为？/虚线，不把错选填入或变更缺口，不提前展示答案。 |
| hint | 只有现有 hint=true 才给第一组对应位置加“看这里”标记；缺口仍？。 |
| right | 仅按 motionFrame 恢复第二组缺口动作，加静态“补回了”；大图可显示该已揭晓动作，不重播/确认/领奖。 |
| skipped | 大图和第二组保留？与跳过文案，不标补回或恢复答案。 |
| swap / edit | 回编辑阶段，按原规则保留作品、角色和位置。 |
| correct / demo | 原确认结果/合作贴纸链与8100ms独立示范保持；不把新舞台数据借给示范。 |

现有 edit/playing/paused/finished/challenge/result 的全部控制、玩法开合与面板 epoch 不改；声音、退出和填满后的家庭自述仍直达，屏幕补格/示范结束不伪造现实完成。安全说明保留可坐着玩、换动作或只看图、手机不识别动作。

## 纯派生与稳定身份

motionSlots 增加 label（空为“还没选动作”），motionGroups.beats 增加 label（缺口为“缺一节”），都以已有 moveCard/motionFrame 为依据。motionStage 只派生 kind（edit/beat/arrived/gap/restored/skipped）、icon、label、position（播放/暂停/到站用 cursor，其余-1）、gapIndex（挑战 gap，否则-1）、pulse（只 playing 的有效 cursor 为 a/b，其他为空）。不读取时钟、不产生写入或副作用，不建立另一状态机。保留原有字段供既有逻辑使用。

组以 group.index 为 key，非编辑车厢以 beat.position 为 key，编辑按钮以 slot.index 为 key；禁止动作ID、cursor或token作key。edit边界可切换 button/view，普通拍点不能重建舞台、大图或控制树，不能主动移焦点。大图和非编辑车厢有动作/组位置可读标签，不使用每拍强制 live region。纯装饰不重复朗读；真实读屏待验。

## 有限动效与布局

删除旧 train-running/beat-train 无限左右摆动。只有 playing 且无 demo 的大动作图做一次220–300ms轻微落拍（约上移3px、scale≤1.04），外框、文字、按钮不动。两个内容相同、名称不同的 CSS keyframes 随 cursor 奇偶 a/b 交替，以常驻同一节点支持 AA/AAA 连拍；不新增计数器、timer、animationend 或动画驱动进度。

edit/paused/finished/challenge/result/correct/demo及后台停播均无 pulse；既有 haltMotion、playMotion、motionAction、openMotionDemo 等函数逐字保持，不改末拍900ms、默认关声音或旧控制身份。减弱动态 media 用明确且不低于动效规则特异性的选择器关闭动画/过渡，不用 WXSS 通配符；静态动作/当前/缺口标记完整，能力不支持也可玩。

舞台限 motion-play 局部，车厢 flex:1/min-width:0/box-sizing:border-box；小车头固定窄宽，轮子连杆在预留空间内。编辑触点至少48px并延用约96px的最小车厢高度；大图区域约88–104px最小高度，可被内容撑高。文字自然换行，标记不只靠颜色，不设整屏固定高度或截字。320/375宽度、字体放大与emoji差异需真机核实，不声称首屏必然容纳全部区域。

## 验证与交付

复用现有实际 Page/WXML 求值器：两节AB/AA、三节ABC/AAA逐拍图/唯一当前车厢/稳定位置key，首拍立即与末拍完整时段；AA/AAA的pulse交替、暂停/逐步/后台/示范/确认不留动效。挑战错/提示/对/跳过验证第一组、固定缺口与快照，尤其 stage/第二组不提前揭答案。保留既有各阶段按钮集合数量、旧事件/面板身份、预算/音频/示范/家庭自述回归；不增只镜像CSS字面的布局单测。

完整 npm run check、packet/review，核74源码摘要覆盖、库/pub逐字、41产物≤1.5MiB以及仅team三件可能变化，其他38件逐字保持。固定审核包仍未签收。精确实现经另一fresh独立审查及必要修复复评后，按既有授权PR/双CI合入、主树构建同步、仅官方CLI open/preview内部产码。原UI/资源STOP不解除，无upload/release；小屏/触摸/听感/读屏/家庭趣味、双端分享、不同具名真人来源/权利/适龄签收和平台发布均待实证。长期总目标保持，不创建自动化、不据绿灯上调60分。
