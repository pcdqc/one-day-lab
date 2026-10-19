# 动作火车主卡直接到空白编排台

2026-10-20，基线main115f65d71c712739294120cc977939ab751de845（#130），分支codex/motion-direct-entry。用户授权主线优先阅读负担、引导和好玩，Astra实际只读当前入口/准备/动作及Page/bundle确认固定activity仍先c3交接再点direct。此次让一次合法固定请求直接看到可操作空车厢，确定减少一屏交接和一次点击，不宣称更受喜欢或小兔姿态已通过试玩。精确合同先fresh独立方案审查；实现另fresh精确代码审查/修复复评，通过后按既有授权PR/双CI/官方内部预览。

## 固定范围与替代关系

所有严格合法的`?activity=motion`首次请求都使用新落点，不识别来源为儿童页、不新增from/query字段。kids/home导航、准备确认、休息中永久丢弃请求、一次消费、失败恢复、邀请优先与草稿守卫保持。普通无参数合作菜单、完成页再玩一次的手动select仍c3 handoff，热身/direct/c3完成后c4handoff与其原退出/开始均保持。

本增量替代music-entry-design.md“固定activity进入c3且不得自动c4”及其第5/6条相应落点和验收；替代kids-play-menu-design.md“动作入口仍先到怎么玩”。两份历史合同仅前置说明，旧来源/预算/准备/失败合同和历史证据不抹去。motion-focus-design补固定入口与开关文案变化；原阶段/身份/按钮表不改。acceptance-music-entry的当前验收第2条更新，历史259结果留存且不套用。

产品仅team TS/WXML：selectMission入口初始化与已有玩法开关收起文案由“换个玩法 ⌄”改“玩法与示范 ⌄”，展开仍“收起玩法 ⌃”，面板内☝怎么玩保持。不新增按钮/状态/规则/组件/资源/时钟/音频/存储/权限/网络。兔子造型/pose/播放、全部既有动作handler/纯规则/音频/预算/准备/kids/home/其他游戏与库pub逐字保持。

## 请求与初始化

`selectMission(id:unknown,entry:'handoff'|'motion-edit'='handoff')`保留_visible→clock→rest→mission白名单；非法entry拒绝，motion-edit仅mission.id===motion且view===menu接受，错误mission/非menu不得退化为普通select。手动select只传id，不从dataset解析entry。onShow仍先取出并清空_pendingMotion，再clock；仅原pending&&!rest&&view===menu分支改为selectMission('motion','motion-edit')，不在onLoad开活动、不伪造direct事件或先进入c3再跳。

合法motion-edit用同一scene初始化mission motion、index1/task c4、view play、全新motionBoard空白两节edit和原snack/find重置、correct=false/feedback空；面板/示范经原scene→haltMotion关闭，最后childBudget(true)保持。普通handoff仍index0/task首项/viewhandoff。没有播放/示范timer、音频上下文、自动示范/播放/确认/贴纸；即使保存的声音偏好true，进入也静音，仍须主动播放。

_pendingMotion首次遇rest或非menu也消费丢弃；后续show不重放/覆盖作品。空白/半成品/已编好后台保留，播放后台仍按原paused恢复，面板关闭。旧direct/pick/toggle/面板身份跨阶段/后台/休息的原守卫保持，新入口不产生新异步回调；家人确认与贴纸仍双主动。c4顶部结束仍回原合作菜单，系统返回可回儿童菜单，不加定制返回状态或改2/2进度。

## 验证与交付

原位改真实菜单→URL→team用例：双声音偏好均c4空白edit，实际两空槽/三动作/禁用播放/声音退出开关、无c3交接按钮；主动开玩法与示范→怎么玩→关闭验证原独立示范与空白玩家隔离。原年龄/无奖励/主动确认收贴纸断言保留。准备往返只更新最终c4落点，保存失败、畸形activity、邀请优先、初始/准备中/确认到期休息、kids隐藏非菜单到期、导航失败迟到/同步异常及花园草稿矩阵全部保留。

扩一次消费/后台用例，另小参数化覆盖空白/半成品/填满恢复；补pending非menu不覆盖作品与特殊内部入口错误mission/隐藏/休息/非menu拒绝、手动dataset不得改entry。普通合作菜单仍可真实选motion→c3热身或direct，c3完成→c4handoff原menu退出保持。复用现有动作阶段/身份/预算/声音/示范/姿态回归，不复制整套框架。

在mini-bundle首个实际共享包用例的kids段末走kids.menu→openMotion→由真实URL解析team.onLoad/onShow，断言c4空白，然后回菜单继续原snack/motion热身链；保留只有一份题库、包内同步加载、cache.size===files.size与禁止网络。现有shared预算/clearEpoch证明不改。

实施后受影响定向、完整npm run check、packet/review。82输入预期只team TS/WXML与scripts/family-review.mjs变化；46产物预期只team JS/WXML两件变化、其余44含teamWXSS/点心/库chunk/音频逐字保持，≤1.5MiB。库pub rev99/v61、110知识208不同场景题112来源、100作品56节选0全文不变，无内容导入；两树各49旧件已备份pre-motion-direct-entry-build。四当前文档/审核描述同步并保存旧历史，精确复评/双CI后授权合入、主树同冻结并仅官方CLI open/preview。

原UI/资源STOP保持，不用browser/桌面/CUA/CDP/账号连接器或旁路，不直接读/哈希/复制/覆盖/提交project.config.json，保留全部历史。无upload/release/自动化/儿童个人数据。真实首次上手、小屏/大字/读屏、孩子自发编改、姿态辨认/听感与家庭趣味仍待；用户上批姿态问题尚未回复，不据沉默或工程提升60分。不同具名真人精确来源权利适龄签收、家庭/双端实际分享/平台及长期整体目标保持。
