# 动作火车：小兔按你们的作品跟着做

2026-10-20，基线main a6e99f009a86600fd150550fbf5f69e563af45e6（#129），分支codex/motion-performer。用户授权主线决定排版、优先有趣好玩并用Astra复杂规划。Astra实际只读当前Page/纯规则/音频及舞台测试，确认大图目前仅emoji与260ms整体落拍，尚无角色按作品做动作。本批把改一节映射到同一只原创小兔不同的手臂和手掌姿态；不新增游戏入口、动作、规则、声音、计时、奖励、数据、权限或内容版本。精确合同须fresh独立方案审查，实施提交另fresh独立代码审查/修复复评后才按授权PR/双CI/官方内部预览。

## 状态与范围

只改team TS的motionBoard纯派生、WXML/WXSS、受影响真实Page测试、审核说明与文档。motion.ts/motion-audio.ts、demoFrames、所有事件处理/生命周期/音频/预算/存储/分享/其他游戏与库pub逐字保持。保留motionStage的icon/label/kind/position/gapIndex/pulse，只增pose:MoveId|'neutral'，没有lastPicked或另一状态机。

| 阶段 | pose与可见反馈 | 动态 |
| --- | --- | --- |
| edit当前槽已填/空 | motion.moves[motion.slot] / neutral并保留＋ | 静态 |
| playing | 当前motionFrame[cursor].move | 只原pulse a/b且!motionDemo |
| paused/step | 当前cursor动作 | 静态 |
| finished | neutral并保留到站标识/短句 | 静态 |
| challenge open/wrong/hint | neutral并保留？ | 静态，不读答案或picked |
| right | 已揭晓第二组缺口动作 | 静态 |
| skipped | neutral并保留？ | 静态 |
| demo | 玩家原静态pose，示范继续原独立图帧 | 玩家无动态 |
| correct | 原确认区替换作品区 | 原结果保持 |

pick自动转下个空槽必须保持；首次选完若当前槽已空，显示中性兔与选个动作，不暗加刚选动作缓存。填满或主动点已有车厢可预览对应姿态。三动作原文保留clap拍拍手、wave挥挥手、palms摊开手，palms不得改成双臂高举。

## 原创角色与关节

常驻motion-stage/motion-stage-icon与原可读标签保持。一个144×120px局部画布、同一套兔子耳/脸/身/两组上臂、前臂、手节点，通过pose类改几何；不按动作/cursor/token设置key、if或循环重建兔子。原车厢与选项emoji仍是编排符号，未知/到站标识可用原icon，装饰全部aria-hidden，不加每拍强制live region。自然高度，不固定整屏或截字；小屏/大字/读屏仍待实机。

画布坐标基准：头x48–96/y27–69、身x53–91/y64–113，肩点(52,72)/(92,72)。耳后→身脸→上臂/前臂→手明确层叠，双手在身前可见。每侧肘为关节原点，上臂连回肩；前臂外容器定方向，其内swing同包前臂段和手，以同一肘旋转，避免手漂浮。可一致微调绘制尺寸，动作关系不可变。

- clap：肘(44,87)/(100,87)，手中心(66,84)/(78,84)，竖掌宽各12px，在x72真实相接；两侧前臂连续接到掌，不以对勾/光线代替相碰。
- wave：一侧肘(111,67)、手(117,44)在脸旁；另一侧肘(48,88)、手(48,101)在腰旁。只有高位前臂挥动，不能整角色横移。
- palms：肘(40,87)/(104,87)、手(31,79)/(113,79)，两掌朝上、分开且位于肩线以下；用向上开口的掌底圆弧/指纹等表达手掌，不拿箭头或高举替代。
- neutral：两臂垂放、手不相碰、不朝上、不举起；空位/未揭晓/到站不残留任何动作轮廓。

## 有限动作与原身份

删除旧大图整体落拍。原pulse a/b只选择两套名称不同内容相同的部件关键帧，仍260ms一次，无延迟/无限动画/动画事件。clap两前臂从稍张开收拢，约中段双掌相碰，末段保持相接；wave仅高位前臂绕肘两侧轻摆回基准；palms双前臂小幅抬展回双掌向上基准，不超过肩线。动画只改内swing相对角，100%为0且静态前臂/手几何本身完整，不靠forwards才成立，无姿态切换transition。其余约640ms保静态。

末端reduced-motion明确覆盖所有真实swing动画部件与a/b选择器，关闭animation/transition，静态姿态仍可区分。若平台漏掉动画重启，仍显示正确静态pose，不补timer或重建节点。普通tick仍motionUpdate(false)，不轮换motionToken/面板身份或移动焦点；原首拍立即、末拍900ms、4/6拍、主动续播/音频失败/中断保持。haltMotion、后台/休息/退出/确认/示范清理沿原函数，未增加异步回调。

## 验证与交付

扩已有真实Page舞台/挑战测试：AB/AA/ABC/AAA每拍pose、a/b、唯一当前车厢、稳定节点/控制身份；暂停/逐步/后台/示范/确认无动态；所有缺口open/wrong/hint/skipped仅neutral+？，right才恢复已揭晓动作。原按钮集合、预算/音频/示范/家庭自述和贴纸断言保持。补一项编辑闭环：自动空槽中性→点旧槽预览→替换一节→仅对应位置两次播放改变→结束换人保作品，零新增timer/声音/奖励。

源码与独立审查具体核关节和手掌边界、wave仅单手高位、palms掌向上且分离、层叠/有限帧终态/减弱动态覆盖；模板/数学证明不当作原生可辨认证据。实施后定向与完整npm run check、packet/review；82输入/46产物≤1.5MiB，仅team三产物可能变化，其他43含点心/库chunk/音频逐字保持。库pub rev99/v61、110知识208不同场景题112来源、100作品56节选0全文保持，两树49旧件已备份pre-motion-performer-build，不手改generated-content。

精确独立实现复评通过后按既有授权合入、主树构建同冻结、仅官方CLI open/preview。原UI/资源STOP保持，不用浏览器/桌面/CUA/CDP/账号连接器或旁路，不读/哈希/复制/覆盖/提交project.config.json。无upload/release/自动化，全部历史分支与工作树保留。实际角色动作可辨、读屏/小屏/听感、孩子主动改动作和家庭趣味、双端/实际分享/不同具名真人精确来源权利适龄签收/平台及长期整体目标仍待，不据工程上调60分。
