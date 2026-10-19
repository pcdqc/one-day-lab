# 从儿童菜单找到动作火车

2026-10-20 当前增量：motion-direct-entry-design.md替代本历史合同“固定activity先c3且不得直c4”及第5/6条对应落点和验收；合法请求现在直达c4空白编辑，普通手动合作入口仍c3。准备/休息/消费/声音/失败恢复/草稿/邀请及其边界全部保持。以下原合同与原版本证据留存，不将原68摘要/259检查套用新实现。

2026-10-19；基线main fa4914907acc21a128ce2109c79c31fb02c75f20。用户授权主线安排，重点有趣好玩；Astra只读规划后固定本合同，经另一新上下文精确方案评审才实施。此次补发现路径，不新增游戏、题数或音乐内容，不宣称已经更易发现。

## 可见入口

当前儿童菜单没有动作音乐玩法；现需首页“我们一起玩”→动作火车→直接编动作。保留三张原主卡，在它们下方、形状创作前增加一个现有secondary样式短按钮：“👏 动作火车 · 和家人一起玩 →”。不增加第四张大型卡、选择页、说明段或插画。按钮进入已有motion/c3交接页，那里保留三步怎么玩、主按钮直接编动作和可选接火车热身；不跳过说明、不自动进入c4或播放。

儿童菜单及原火车完成页“自己编一列”统一明确为“🛠 编一列形状火车 →”；难度标题改为“厨房 / 规律火车，选个难度”。所有旧入口和默认开放保持，不让人误以为该难度控制动作火车。动作页“换个活动”仍回合作菜单，系统返回可回儿童页；不加from参数或定制返回状态。不开启声音，保存过的用户偏好照常读取；进入动作页不发声、不自动示范。

## 固定跨页合同

1. kids新增openMotion，仅_visible且view=menu接受。先clock检查预算；已转休息则不导航。调用onHide结算并停止源页计时，使旧事件失效，再固定navigateTo `/pages/family-team/family-team?activity=motion`。导航fail或同步异常仅在本次hide的_clockRun仍相同且当前不可见时恢复onShow，重建源页守卫/预算计时；新跳转、真实hide/unload或已恢复后旧回调不得再唤醒。原生重复onHide幂等；不从dataset拼URL，不把motion加入Game/GAMES或邀请协议，不保存花园草稿或改变原本机记录。
2. team新增onLoad，仅q.activity严格等于字符串motion时设置私有_pendingMotion=true，其他值false。普通无参数入口不变。不持久化query，不使用真实身份或来源参数。
3. onShow未playReady时，复制合法pending值后立即清空；仅有合法请求时先childBudget(false)结算检查，正在休息则丢弃，不附activity。按原reLaunch首页准备，仅未休息才附固定 `&activity=motion`。不启动活动、奖励或声音；无请求的旧路径不增加预算调用。
4. 首页解析后destination=team时才接收activity=motion；接收、onShow以及openPlay确认转交时，仅有合法请求才childBudget(false)复查，遇到休息立即永久清空本次activity。这样初始休息中到准备页、等休息结束再确认，不会重新出现请求；也覆盖准备期间预算到期，普通菜单仍可进入以显示休息页。合法challenge始终优先目的kids，activity清空；无效邀请沿原忽略逻辑。openPlay只向team输出固定activity，不透传任意字符串；kids仍只输出原合法challenge。home的back/adult/preparePlay/onHide均清activity，确认写playReady失败不得导航。不声称能观察准备页不可见期间外部未观测的任意状态历史。
5. 准备完成的team onShow先取出并清空_pendingMotion，再clock；只有当前非休息且view=menu才能选择motion，进入已有c3 handoff。当前休息也消费丢弃请求，十分钟后只回普通菜单，不能延迟自动进入。后续onShow不再重放query，不重置作品、阶段、帮助或用户声音偏好。
6. 把select的查mission、初始化handoff、childBudget(true)提为内部selectMission(id:unknown)，手动select与合法初始入口复用，不伪造TouchEvent。内部保留_visible、clock、rest及合法mission检查。不调用start/direct/play/demo/sound，不设置correct或发贴纸；原c4家庭自述及主动收贴纸链不变。

## 范围与验证

仅family-kids TS/WXML、family-home TS、family-team TS、Page测试、审核描述与文档。不改WXSS、纯规则/音频/预算/存储schema、内容库/投影/生成或邀请、素材/权限/网络。rev90/v58和所有计数保持。双树各40当前实际旧件已备份pre-music-entry-build；真实project.config.json不直接读取/哈希/复制/覆盖/提交，历史分支和成果保留。

必须验证真实模板按钮与导航URL组成完整路径：

- 已准备的儿童菜单真实按钮→记录URL→team onLoad/onShow→motion/c3 handoff→真实直接编动作按钮→c4 edit，只有一个新增菜单按钮；没有播放/示范计时器、音频上下文、correct或奖励。
- 未准备的固定activity URL→首页准备→确认→team handoff；保存失败不导航，返回/切成人/普通kids/team/首页隐藏清activity，不串入旧选择。合法旧邀请与activity同在仍到原挑战；未知、大小写、数组、对象等畸形activity忽略，不回显到URL。
- kids隐藏、非菜单、预算到期旧入口拒绝；源页计时停止，原生再次hide不重结算。完整覆盖playReady=false且初始休息→team→准备页等休息结束→确认，以及直接准备URL初始休息、准备期间确认时到期：请求不得跨休息进入活动。准备后的首次team也消费请求，即使正在休息，休息结束只回菜单。进入后后台返回不重置c4作品，不自动恢复播放；保存过声音开启也不因导航发声。
- 原形状创作/难度/三游戏/普通合作菜单/热身仍可达；旧邀请、预算、花园未存草稿、原主动确认/贴纸链保持。首次准备不修改成人年龄/角色或绕过playReady，门槛不是身份识别。
- 导航失败后原菜单可选难度、重试或开旧游戏，预算重新计时且未存草稿不丢失/暗存；同步异常恢复，双重fail幂等，新跳转/真实hide/unload后的旧失败回调不唤醒页面。

定向Page检查、完整npm run check、packet/review，核对库/投影/规则/音频逐字同、68项manifest及1.5MiB真实预算。精确代码新上下文独立评审，修复复评后按已有授权PR/双CI合入、主树同步和官方CLI内部预览。编译产码不等于真实界面已验，原UI/资源STOP不绕过。

真人需无口头指导找到动作入口，理解动作与形状区别，能开关声音、看说明、返回/退出；小屏/大字/读屏、家庭趣味、iOS/Android与实际分享、不同具名真人精确来源/权利/适龄签收及平台正式发布均待实证。252项旧检查不能替代此证据，60分评价不据代码或按钮数上调；匿名离线及长期目标保持，不创建定时任务。
