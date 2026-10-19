# 动作火车：收拢操作与当前行动

2026-10-20 当前入口增量见motion-direct-entry-design.md：固定合法activity直达c4空白编辑，普通c3交接/热身仍可达；已有玩法开关收起文字改“玩法与示范 ⌄”，展开仍“收起玩法 ⌃”。本合同阶段按钮数量/动作归属/身份/预算/声音不变，下文保留历史文案与设计基线。

2026-10-19。基线 main `335be74e3eedd930f785f1b211025bc05c776a6c`（厨房 PR #96）；用户授权主线排版，重点有趣好玩。本合同由 Astra 只读规划、主线整理，提交后须独立新上下文评审再实施。不是实际手机界面或家庭趣味证据。

## 问题与范围

现有 c4 两节填满 edit 条件命中16个按钮，三节17个；paused11个且 step 重复，finished9个且补格藏在工具行，顶部/底部退出重复。数量包含禁用按钮，来自模板条件，不代表首屏容纳数量。收拢为“编动作 → 开火车 → 到站补一节或换人”，不增加游戏、纯规则、素材、声音、预算、数据或权限。

仅改 team TS/WXML/WXSS、相关 Page 测试、审核说明和文档。纯 motion/audio/kitchen、canonical 内容与版本 rev89/v58 保持；现有 c3 热身仍可跳过。handoff 改为先讲轮流选动作、跟着做、到站可补一节，另标明接火车是可跳过热身，不把形状选择当动作玩法第一步。

## 阶段和入口

c4 **play** 顶部唯一退出为 `motionAction/end`，携带 motionToken；删除底部重复退出。其他活动及 c4 handoff 保持原 menu：完成 c3 后仍会进入 c4 handoff，而 motionActive 只接受 play，不得把该交接页退出误绑到 end。声音始终直达。`motionReady && !correct` 时家人确认始终直达，48px最小次按钮；不是播放、补格或示范解锁。示范覆盖层先关闭才可操作底层，沿用现有守卫；playing 先暂停，再展开进入示范，不保留隐藏 demo 旁路。

| 阶段 | 主区 | “换个玩法”展开内容 | 默认按钮数 |
| --- | --- | --- | --- |
| edit | 车厢、三个动作、播放（未填满禁用）；玩法开关、填满后家人确认 | 2/3节、换人先选、怎么玩；填满后另有补格、逐拍 | 两节未满9/满10；三节10/11 |
| playing | 暂停、家人确认；不显示玩法开关 | 无 | 4 |
| paused | 继续主按钮、唯一下一拍、玩法开关、家人确认 | 从头开、补格、回去改、怎么玩 | 6 |
| finished | 补一节主按钮、换人再编、玩法开关、家人确认 | 逐拍、回去改、怎么玩 | 6 |
| challenge | 三个补格动作、提示、跳过、玩法开关、家人确认 | 回去改、怎么玩 | 9 |
| challenge-result | 换人再编、玩法开关、家人确认 | 回去改、怎么玩 | 5 |
| correct | 收下合作贴纸、重新编一段 | 无 | 4 |

数量包含顶部声音/退出；展开额外 edit 未满4/满6、paused4、finished3、challenge/result2。低频入口自愿收纳，不是成绩解锁；edit 填满/paused 仍可展开直接补格，不要求先播放。保持三节、重复动作、换人保留作品、逐拍、提示/跳过、可重复独立示范及直接家庭自述。演示仍8100ms、关闭回原作品，原 playing 回 paused，不自动续播。

当前一句提示集中：edit 未满显示当前选取者/车厢，填满“编好了，开火车一起做”，保留“点车厢可换动作”；finished“到站啦！补一节试试？”。安全和自述合为“可坐着玩，不舒服就换动作或只看图。由家人确认，手机不识别动作。”挑战成功不冒称现实完成。布局延用既有 flex 居中和自动高度，面板有独立间距/浅底，核心操作优先；不能以源码样式声称真机已对齐。

## 交互身份

新增私有 `_motionOptionsEpoch`，data `motionOptionsOpen:boolean`、`motionOptionsEpoch:number`，不改 MotionState。不能以折叠轮换 motionToken 取代独立面板身份，否则会误吞有效暂停/静音/退出。

1. 展开开关及全部面板按钮同时带 motionToken、options epoch、明确的面板来源。事件按现有可见性、预算、任务、motionToken 顺序守卫，再核对来源、epoch和当前阶段允许动作。主区也按阶段限定动作归属，缺少/伪造面板身份不可把隐藏操作当主区执行；不能为旧测试留无身份旁路。
2. toggle 只限活跃 c4、非 correct、非 demo，edit/paused/finished/challenge/challenge-result。校验旧 epoch 后切 open、递增 epoch；不调用 haltMotion，不换 motionToken/playEpoch，不触音频/作品/贴纸。
3. 面板动作要求 open、epoch一致、动作属于当前阶段对应集合，ready限制沿用。edit/paused 的 challenge、edit/finished 的 step、edit 的 swap 属面板；finished/result 的 swap、paused 的 step 属主区。面板不得伪造主区来源绕过开关。
4. 现有 haltMotion 统一关闭面板并递增 epoch；已接受作品操作、阶段变化、示范打开、确认、后台、休息、退出都失效旧面板事件。length/swap 即使同阶段也收起。sound不收面板或换身份；普通播放 tick/示范帧保持现有身份，真正结束按现有 halt 路径。
5. 旧 toggle 开—关后不能再次打开；关—重新开后旧面板动作无效。主区声音/退出/确认不因单纯开合失效。同 run 逐拍后暂停/静音/退出、示范立即关闭的已修复语义保持。

## 验证与交付

- 实际模板条件/循环求值验证各阶段可见按钮集合与数量，唯一退出、唯一 step；不以静态正则出现次数代替可见性。
- 完成 c3 → c4 handoff 时，实际顶部 menu 仍可退出；c4 play 的 end 则必须带当前 token，旧退出不能作用新作品。
- 通过实际可见入口验证所有旧玩法可达；补格对/错/跳过、演示结束、展开收起都不设置 correct 或发贴纸。
- 捕获旧 toggle/面板事件验证关闭、重开、阶段切换、后台、预算休息均失效；单纯开合不改变作品、motionToken、播放 epoch、音频、correct/贴纸；当前主区事件仍有效。
- 复用有效217项基线，实施后跑受影响定向与完整 check、packet/review，核 canonical library/publication 逐字不变、实际摘要覆盖/包体。实际40文件前置备份已分别保存在两树 pre-motion-focus-build / pre-motion-focus-main-build，敏感配置排除。
- 精确代码提交独立新上下文评审、修复复评；通过后按既有授权 PR/CI 合入，受保护主树同步、官方 CLI 内部预览。保持全部历史，不读改真实配置、不访问被 STOP 的 UI/资源。实际界面、音频听感、家庭喜好、双端/分享、人签/平台继续待验，总目标未完成。
