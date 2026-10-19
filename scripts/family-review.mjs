import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { root, loadFamily, loadLibrary, checkFamily, manifest } from "./family-content.mjs";
import { libraryStats } from "./family-library.mjs";
checkFamily();
const { catalog, sources } = loadFamily(),
  packet = manifest();
const library = loadLibrary();
const lines = [
  "# 家庭游戏屋 · 独立内容审核包",
  "",
  "找一找c5/c6：一人选形状，另一人线下指找，家人确认后交换角色。可换目标、换人、未找到继续或退出；两轮尝试结束记录原有合作贴纸，不代表系统识别真实结果。无拍照、录音或身份采集；后台暂停、休息及退出清理沿用活动预算。",
  `草稿 v${catalog.version}；摘要 ${packet.hash}`,
  "",
  "未签收。逐条核对来源、原创表达与素材权利、年龄外推和适用边界；题目答案和剧情结果都是编辑设计，不是对具体家庭的诊断。",
  "用户界面按反馈移除审核横幅，草稿状态仍保留于CMS、审核包和构建记录；生产构建签收门槛不变。首次游戏由大人点击确认3–6岁活动范围，不采集身份；大人知识年龄不锁定儿童游戏。知识题显示明确答案，并在内部离线页面展示具体依据与边界。",
  "",
  "儿童三游戏：新普通厨房为两位固定客人、苹果/草莓图示订单，先选盘再放，按种取回，逐盘核对缺少/多余且保留作品；初试每盘1–2份单品、进阶2–3份至少一盘混搭、挑战可自愿一次改单但不增题。每盘最多4份，每轮5个不同有序初始订单；池8/30/26及确定性seed。旧四段厨房邀请保留原1–3/1–5/1–10单盘规则，新五段.k2显式双客人，旧端拒绝后缀回普通入口；不共享作品/身份/成绩。另有AB/AAB/ABC规律接续、山水日月木可视图字配对。无配音，不宣称掌握发音、营养效果或提升智力。所有游戏默认开放；5/10/15分钟活动预算与10分钟休息是产品设置，不是医学建议。",
  "",
  "贴纸小花园：kids独立decorate场景，九格任意放置/覆盖/取回及一步撤回，三基础材料随时开放，原四奖励只作可重复附加材料，不消耗/不发新奖/不评分。固定白名单布局仅本机，无文字/照片/身份/作品分享，清除记录一同删除；失败草稿仅页面内存保留并提示重试，预算/其他偏好写入不替它保存。当前活动预算覆盖装饰/观察，写失败时仅Budget共享内存兜底续算，成功清除记录后旧页作品/缓存失效。系统emoji和原创CSS背景，无新图声资源或权限；实际布局/读屏/家庭趣味仍待验，不宣称教育效果。",
  "逐客送餐：同一双客人订单改为选谁、配给谁、主动送给谁；每客独立editing/retry/received，送错只核本盘，一客收到不代表整题完成。另一位未收到时可拿回来改，原食物保留且须重新主动送出；第三档一次改单仅作废目标核对/收到状态，另一盘保持。两位均主动送对后才下一题，五题链和原贴纸保持；旧全局serve不作隐藏旁路。未选盘时送餐按钮禁用，收到盘的食物改静态且无独立取回事件，整盘按钮拿回并保留食物（直接点盘子批次替换旧独立撤回行）；示范帧6仅兔收到、7–8熊待送，12帧/10800ms及玩家隔离保持。这是互动节奏改进假设，不是家庭趣味或教育效果证据。",
  "兔熊点心会：原两卡/两盘/食物复用，装盘已有中性共享桌面，主动收到后就座布纹、两位收到后庆祝桌布；摆对未送不提前成功，拿回或改单只撤回目标。选盘、增减、新增的一份、错送、送达各有目标明确的有限原创CSS回应，非目标不重演；静态收到/差额优先，减少动态媒体规则关闭本批动画。仅双方served后原卡头变为两个角色按钮，可选兔或熊先打招呼、另一位随后回应，能重复换先手也能立即next，无新完成条件/计时器/奖励。临时回应只在Page内，后台/休息/菜单/示范/换题清除，旧事件受原任务身份和预算守卫；示范10/11帧独立展示兔先/熊跟随。规则、seed、邀请、五题/贴纸、库/投影/音频与存储不变。原生排版/动效/无障碍及家庭趣味均待实证，不构成教育效果或真人签收。",
  "你点单我来做（照图模式）：独立family-cafe页，同机自己为两位客人编每位1–3份订单，九配方81对允许同单/纯品/混合；主动交给伙伴，再主动逐客送出。收到整盘可拿回保留食物，错送只给缺多水果图，不扣分/清盘。双方收到后自愿换角色或保持同人重编，原订单留作修改、盘子清空；没有五题链或新贴纸/成绩。图示对照从一苹果圆一拍到加草莓圆尖两拍，三步短图示、角色/开始和看示范主动入口；独立16帧×900ms（名义14.4秒）先明确预置兔苹果/熊草莓示例单，再给兔加草莓、交接、逐份装送、主动点角色演兔圆尖两拍/熊尖一拍。收到不自演，当前拍/完整预告/目标有限CSS动作对应，手指只标实际操作帧，另一客静态；示范只读且静音，即使偏好开也不创建音频/监听，不污染玩家。末帧满900ms后停timer、结果保留待主动关闭/重播，滚动内容外保留两个控制；全部前台阶段含静态结果/示范计同一预算，后台停止，到期清局休息、clearEpoch阻止旧订单复活。所有控件身份/边界守卫，普通增减含清retry保持连续点击。新页不保存作品、不带订单/角色/seed分享，只分享通用首页；无新知识/数据/权限/网络或教育效果主张，声音现按下述小节奏合同复用本机偏好与原素材，旧k2/邀请/c1c2保持。玩法/文案为AI辅助原创产品设计，真实布局/传播/读屏与家人是否愿意轮流仍待实证，非趣味/真人签收证据。",
  "照图模式小节奏：九种合法订单按每份一拍、固定先苹果圆圆后草莓尖尖展开完整1–3拍序列，不是点选先后。真实主动收到后才可点角色开演，当前按钮为停一下，停止后可重演，点另一已收到客人切客；单有限run/900ms时钟，准时总900/1800/2700ms，迟到只显示应在的下一拍或漏整拍停止、不追赶，到名义期限后的首个可执行回调停止，不声称实时精度。每拍600ms有限CSS、当前图/拍标记与完整预告一致，重复同形也有拍身份；只重建目标非交互角色子节点，另一客编辑/帮助/送达不中断且不重演其cue，当前拿回与全局边界先停止。自然结束只换performRun不换食物token，旧表演/停止无效且连续增减保持。清除/playReady撤销优先覆盖全部预算入口，旧预算/示范/表演timer和hide不重建被清存储；其他纯规则/库/pub/存储schema/题数保持rev91/v58。复用游戏屋soundEnabled本机偏好默认关；主动开关不发声，仅主动表演每拍复用原创wave/clap轻音，无循环底乐或新资产，音频仍129776 bytes；共享MotionAudio的backgroundMelody可选false，默认保持动作火车。关后同run再开不插声、失败该run静音继续视觉，中断停止需主动重演，旧错误/监听不影响新run。后续16帧独立示范另用只读局面投影圆/尖逐拍，不调用真实玩家播放器或发声/写玩家。无作品保存/分享订单、新权限/数据/网络/奖励/教育效果主张，原生音画/静音/中断/小屏/读屏/减少动态和家庭复玩、具名权利签收仍未验，不据绿灯上调60分。",
  "直接点盘子：空盘整盘原生按钮，有水果时盘内水果按钮与48px盘沿选择按钮互为兄弟；删除盘外选盘行，不用覆盖命中、嵌套按钮或父容器事件。水果只取回，不切换选中；单客收到改整盘拿回原生按钮，水果静态，撤回保留食物且须再主动送出；双方收到整盘禁用，招呼与下一桌保持。catchtap及原题目/代次/可见性/预算守卫隔离，空盘和两排食物预留稳定盘区，示范选盘提示移入同一盘子。短指令不代操作，规则/库/投影/邀请/音频/存储均不变。真实小屏对齐、触点发现、事件传播/读屏与儿童理解仍待原生及家庭验证，不据模板或工程检查上调60分。",
  "秘密订单（可选看表演猜）：guide主动选择，默认仍照图做，begin后本页整桌/换人固定；作者编两客1–3份，commit立即藏订单和完整预告，伙伴主动看1–3拍圆/尖来装盘，错了不自动揭差额，可重看或明确逐客揭开，收到只揭本客不自演，takeBack已揭保持、换人/重编清揭单。纯cafe-view遮罩order/null、title/trick/完整beats/symbols/差额为空，隐藏静止中性，只在合法request时显示当前形状和第k拍，无总数/未来/组合名，文本/ARIA同步；不声称防设备调试。原cafePlay.canPerform仍真实received，单Performance的request/result复用同一墙钟timer/音频/身份，目标有效编辑、合法送出（含重复同retry）、揭单先停request，另客不打断；正确不自动升级result，旧事件/回调不复活。两个模式独立静音示范，照图16帧保持，猜单20×900ms正常18秒，明确预置例子、藏单、看两拍、试错重看、改盘、收到揭单/另一客自愿揭单/换人；玩家cafe/mode/revealed完全隔离，末帧满900ms保留结果，关闭重播在滚动内容外。普通hide/show和有效导航失败保留模式/揭单但不续播，休息/clear/撤销准备/unload恢复picture与清局；退出迟到失败回调新增捕获clear身份守卫，清除重准备后旧回调只清理不导航/预算写回或唤醒旧页，新show受保护。规则/库/pub/音频资产129776 bytes/存储schema/邀请不变，无新页面/权限/网络/奖励/作品保存、听力门槛或教育效果主张。设计和角色均为AI辅助原创，实际小屏/动效/读屏/音画、家庭理解和主动复玩、具名人签仍待，不因工程检查上调60分。",
  "儿童菜单共玩优先：原七种玩法重新排序，和家人一起玩组为自由点单小店/动作火车，之后单列五项既有小厨房/规律/图字/形状编排/贴纸摆放。每项静态图、标题和动作描述区分用途，贴纸数量低强调且零贴纸仍可用基础材料，难度只标旧小厨房和规律火车；邀请挑战在七项前。保留所有handler/dataset/业务ID/旧邀请，动作仍先到怎么玩；不改TS导航/预算/准备/草稿/分享/规则/库/音频。局部.family.menu-page整卡原生按钮居中，前两min88后五min72，20px标题/16px描述允许换行增长，不截断或强求首屏同时容纳；装饰图箭头aria-hidden，标签可读。仅原有系统emoji/形状字符与原创排版文案，无新资源/权限/数据/网络或动画。一次性真实Page/WXML源码探针及既有回归不证明原生排版/读屏/无提示发现或家庭趣味，仍待实证，不据工程通过上调60分。",
  "儿童动作入口：原三主卡下新增短按钮，固定activity=motion进入已有合作动作火车怎么玩交接页；形状创作和规律难度明确命名，不另加游戏/音乐/题数。仅白名单motion经首次playReady准备往返，合法旧challenge优先；接收/显示/确认时遇休息清请求，一次消费不跨休息自动进入。后续onShow不重置作品，导航不播放/开声/示范、不确认或发贴纸；原家庭确认和主动收贴纸链、规则/存储/预算/音频保持。源页菜单导航先结算隐藏，不替花园保存失败草稿。源码路径检查不证明原生可发现、小屏/读屏或家庭趣味，仍待真人与真机验收。",
  "操作示范：双客人厨房采用独立固定兔两苹果/熊一草莓、10800ms有限示范，展示选盘/错放/按种取回/先送兔子/换盘/再送小熊；9900ms末帧继续保持900ms，到10800ms清计时，覆盖层保留结果供主动关闭/重播，不修改玩家作品/改单/提示/题号/贴纸。示范按钮在同一播放帧更新中保持身份，任务/重播/后台/休息作废旧回调。旧单盘厨房、规律和图字仍使用当前任务的独立演示盘；可立即退出或重播，不自动过关。示范计入预算，离开或到期立即停。新厨房可自愿开关图示帮助，每盘显示放入/取回的差额水果图，同题装盘/改单后保持并更新；主动送出的核对结果优先并与帮助标签区分，关闭帮助不擦除核对结果，摆齐未送不自动完成或领奖。后台保留同题静态帮助，换题/退出/休息清除，示范不改玩家帮助，不代操作，旧厨房帮助保留圆点配对。角色为AI辅助原创代码绘制兔/熊，主动核对后有限温和回应，图示与文字并行，不以动画判定成绩；实际显示、减少动态兼容性、听感和家庭喜好待验，权利/适龄仍待具名真人签收。示范是原创界面设计，不是经过效果验证的教学干预。",
  "",
  "卡牌规则：初始余裕8、沟通空间2、推进0，四回合；上一回合的策略下一回合冷却。帮忙在空间≤1时只推进1；倾听在余裕≤2时不推进。推进≥5对应第一类结局，否则空间≥4对应第二类，其余建议停顿。每个情境24种策略路径，不代表24篇独立剧情。",
  "合作分点心c1：原数量题改为逐个分配苹果，朋友数和总份数取自该题正确数量。点盘子增加一份，减号取回；检查每人一份，提示只展示参照不代操作。可重新分或随时换活动，不以成绩解锁其他活动。之后c2仍为现实中孩子教大人的自述确认，不声称系统观察到现实动作或已验证教育效果。",
  "动作音乐火车c4：轮流编2–3节手部动作，可换任一节、允许相同动作、交换先选者；两组共4/6拍，900ms有限图示播放，可暂停、续当前拍、重播或逐步看。同一作品舞台呈现编排、播放和补格，车头/连接杆/轮子仅装饰；第一组编辑车厢含选取者、动作/空位及正在选标记，播放时两组保留、唯一当前位置与大动作/拍号对应。只playing的大图按拍号奇偶交替两个260ms单次落拍，稳定位置key不重建控制，无新计时器或动画驱动进度；暂停/逐步/到站/后台/示范无pulse，减少动态用明确选择器关闭。补格错/提示/跳过的大图与第二组缺口保持问号，提示只标第一组参照，正确后才恢复缺口并标补回，不冒称现实完成。默认聚焦当前行动，低频操作收在可随时展开的换个玩法；播放中先暂停再展开，暂停页仅一处下一拍，到站主按钮补一节。声音、退出和填满后的家人确认保持直达，不以成绩解锁；交接页退出保留。独立8100ms示范不改作品/答案/贴纸，退出保持暂停；全部前台阶段计入同一预算，后台/休息停止。c3保留为可跳过热身。声音默认关闭，主动开关仅留本机；原创器乐旋律与三种轻音不含真人声，静音/失败均能看图玩。音频与权利记录/生成器纳入摘要，原生播放/听感/真人权利审核仍待。家庭明确自述后才能进入原合作贴纸链；仅结束不发贴纸，不识别真实动作、不拍照录音，不保证教育效果。舞台原生动效/节点保持、小屏/大字/读屏及家庭趣味仍未验证。",
  "",
  "## 原创音频与权利待审",
  "声音不是完成任务的必要条件；当前只核验源文件/PCM/预算/回调合同，不代表真机兼容或听感通过。下列权利记录为AI辅助生成声明，仍需不同具名真人核对精确素材和生成器，不能以此替代签收。",
  readFileSync(join(root, "miniprogram/src/assets/family-audio/rights.json"), "utf8").trim(),
  "## 来源",
];
lines.push(`内容库修订${library.revision}；分项进度：${JSON.stringify(libraryStats(library))}。仅为编辑状态统计，signed=0表示本材料尚未签收。`, "## 候选书目与阅读范围");
for (const b of library.books) lines.push(`### ${b.id} · ${b.title}`, `${b.authors.join(' / ')}；${b.metadataUrl}`, `阅读范围：${b.access}；核对日期：${b.checkedAt}；${b.notes}`, '候选书目不是主张证据，未建立具体支持关系不能用于题目归因。');
lines.push("## 具体来源");
for (const s of sources)
  lines.push(
    `### ${s.id} · ${s.title}`,
    `${s.publisher} · ${s.url}`,
    `资料类型：${s.evidence}；资料核对日期：${s.checkedAt ?? '未记录'}`,
    `实际阅读/访问范围：${s.access ?? '未记录；不能据此认定全文已读'}`,
    `定位：${s.locator}`,
    `边界：${s.boundary}`,
    `已记录的来源依赖：${s.dependsOn?.length ? s.dependsOn.join(', ') : '无记录（不代表已证明独立）'}`,
    `关联候选书目：${s.bookId ?? '未关联'}；来源条目与书目阅读范围分别核对，不自动获得签收资格。`,
    "",
  );
lines.push("## 知识主张及逐项依据");
for (const k of library.knowledge) {
  lines.push(`### ${k.id} · ${k.title}`, `${k.claim}；范围：${k.boundary}`, `核对状态：${k.verification}；${k.checkedBy ?? ''} ${k.checkedAt ?? ''}`);
  for (const support of k.supports) lines.push(`${support.sourceId} / ${support.relationship} / ${support.locator}`, `对应：${support.summary}；限制：${support.boundary}`);
}
lines.push("## 日常场景");
for (const s of library.scenarios) lines.push(`### ${s.id} · ${s.title} (${s.readiness})`, `${s.trigger}；参与者：${s.roles.join(', ')}`, `困难：${s.difficulty}；目标：${s.goal}；限制：${s.constraints}`, `知识：${s.knowledgeIds.join(', ')}；${s.note ?? ''}`);
lines.push(`## ${catalog.units.length}道问答`);
for (const u of catalog.units) {
  lines.push(
    `### ${u.id} · ${u.title} / ${u.age}`,
    u.claim,
    `可尝试：${u.action}`,
    `边界：${u.boundary}`,
    `来源：${u.sourceIds.join(", ")}；${u.locator}；${u.evidence}`,
    `问题：${u.question}`,
  );
  for (const o of u.options)
    lines.push(
      `- ${o.id}${o.id === u.answer ? "（建议答案）" : ""}：${o.text}；反馈：${o.feedback}`,
    );
  lines.push("");
}
lines.push(`## 条件对照试点（${library.contrastPilots?.length ?? 0}组，非新增题）`,
  "固定组序与题序；下列condition/action/summary是既有知识与题目反馈的编辑转化。新增总结待核对，原知识source-checked不代表新总结通过；不是新研究、盲测或效果证明。");
for (const pilot of library.contrastPilots ?? []) {
  const knowledge = library.knowledge.find(k => k.id === pilot.knowledgeId);
  lines.push(`### ${pilot.id} · ${pilot.title} / ${knowledge.id} / ${knowledge.age}`);
  for (const [index, item] of pilot.items.entries()) {
    const unit = catalog.units.find(u => u.questionId === item.questionId);
    lines.push(`固定第${index + 1}题：${item.questionId} / runtimeId=${unit.id} / ${unit.age}`,
      `条件：${item.condition}`, `行动：${item.action}`, `完整原题边界：${unit.boundary}`,
      `来源定位入口：内部依据页unit=${unit.id}；${unit.sourceIds.join(', ')}；${unit.locator}`);
    for (const support of knowledge.supports) lines.push(`具体依据：${support.sourceId} / ${support.relationship} / ${support.locator}；${support.summary}；限制：${support.boundary}`);
  }
  lines.push(`对照总结：${pilot.summary}`, "这是给定情境下的编辑建议，不保证现实中的反应或学习结果。");
}
lines.push(`## ${catalog.stories.length}个原创四回合情境`);
for (const s of catalog.stories) {
  lines.push(
    `### ${s.id} · ${s.title} / ${s.age}`,
    s.goal,
    `来源：${s.sourceIds.join(", ")}；知识：${s.unitIds.join(", ")}`,
  );
  if (s.playPlanValues) lines.push(`有限约定：${s.playPlanValues.join(" / ")}；初始未建立，由合法日志重放。`);
  s.rounds.forEach((round, i) => {
    for (const r of round.variants ?? [round]) {
      lines.push(`#### 回合${i + 1}${r.when ? " / 约定=" + r.when : ""}`,
        r.scene, `空间充足：${r.openScene}`, `沟通空间不足：${r.tightScene}`);
      for (const c of r.options) lines.push(
        `- ${c.label}（${c.style}）：消耗${c.cost}，空间${c.space}，推进${c.progress}。${c.feedback} 低空间：${c.lowSpaceFeedback} 低余裕：${c.lowTimeFeedback}${c.setPlayPlan ? "；本次模拟约定=" + c.setPlayPlan : ""}`,
      );
    }
  });
  lines.push("");
}
lines.push("## 同机合作");
for (const t of catalog.coop) {
  lines.push(
    `### ${t.id} · ${t.title}`,
    `轮到：${t.turn}；图形：${t.visual}`,
    t.question,
    ...t.options.map((o, i) => `- ${i === t.answer ? "建议" : ""}：${o}`),
    t.feedback,
    `现实动作自述确认：${t.offline}`,
    "",
  );
}
lines.push(
  "## 签收方式",
  "由不同于 Codex 的具名真人核对上述材料和实际页面，提供身份标识、精确版本/摘要、时间及来源/权利/适龄边界核对结果。收到真实声明后才记录本机签收；本脚本不会签收。",
  "修改内容、来源、页面、规则或构建依赖会使摘要变化，需重新核对。",
);
mkdirSync(join(root, "artifacts"), { recursive: true });
writeFileSync(
  join(root, "artifacts/family-review.md"),
  lines.join("\n\n") + "\n",
);
console.log("Generated artifacts/family-review.md (draft, unsigned)");
