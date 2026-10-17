# 两组既有条件题：最小增量实施合同

2026-10-17。用于主线提交独立方案评审及后续实施，不是方案批准、实现或发布结论。原规划产出为独立artifact，主线将该合同复制到此正式路径供精确评审。

## 1. 实读事实与本批决定

依据主线intake、next-batches、目标仓库AGENTS；读取实际adult.ts/WXML、family.ts类型/存储、family-evidence.ts、引擎类型、schema/library/import/manifest/review与成人页面测试；另以Git只读读取已审`7b26adf`比较器及CMS展示实现。内容基线main `4a680830`、rev57/v42，比较工具需在实施前先整合；本文不声称两个分支已经合一。未访问外网/UI、未读取AppID配置。

主线整合注：比较工具已由PR #63合入main0bb4556d6ef7e90b172c58aeb0aa3a7f84ccd67d。同期穿衣候选增至rev58/v43，未改下述k29/k30及四题。对照试点本身尚未实施，其导入版本必须按届时实际基线计算；本合同不把穿衣新增计入试点数量。

- k29是junior（9–12岁），k30是teen（12–18岁），均供养育者阅读。其四题runtimeId目前等于questionId，但运行代码必须解析实际投影映射，不把相等当协议。
- 普通随机四题与工具箱单题共用quiz状态。错选已可继续，答对后不能再改，依据往返、字号/收藏调用onShow会保留题目；现有跨年龄收藏单题不会暗改年龄偏好。
- 题目答案、逐项反馈及边界已在权威库。新试点不新建知识、题目、场景或来源，不改变原四题字段，计数保持基线；新增的是显式编排和原创对照总结。
- 现有比较器把未归入七集合的根字段显示为rootChanges，把catalog其他字段显示为metadataChanges。因此本次用**一个小的可选顶层字段**即可完整显示变化，无须扩成第八类CMS编辑集合。

选择：仅两组固定顺序、每组两题；从对应工具箱方法卡自愿进入，使用独立的contrast/contrast-end视图与临时状态。复用成人页面样式、来源页和shuffled，不重构普通quiz或剧情引擎；不加通用课程、复习计划、推荐、账号、网络、权限、解锁、答题持久化或新分享协议。

## 2. 权威内容结构与具体拟稿

`library.json`新增可选 `contrastPilots` 数组。旧库无字段合法且**投影仍不输出该字段**，保证旧快照投影身份不被空数组改写。字段一旦存在，本试点要求恰好下面两组；空数组、null、额外组、未知字段均拒绝。退出整项试点可在独立内容变更中删除整个字段并重新冻结，不做页面开关伪装发布。

每组仅有 `id, knowledgeId, title, items, summary`；items为两个 `{questionId, condition, action}`。不存重复题干、选项、答案、边界、sourceIds、年龄、分数、状态或单独version；这些从题目/知识现值解析。两组顺序固定为recall再example，组内题序固定如下，避免不同排序意味着不同试验却无合同。

```json
[
  {
    "id": "recall",
    "knowledgeId": "k29",
    "title": "复述卡住，两种情况",
    "items": [
      {"questionId": "q-guided-blank", "condition": "读懂了，却不知从哪里复述", "action": "给一个具体问题，让孩子自己回想。"},
      {"questionId": "q-guided-words", "condition": "关键词的意思还没懂", "action": "先解释关键词，再让孩子试说一句。"}
    ],
    "summary": "先分清是想不起来，还是词义没懂，再决定怎样帮。"
  },
  {
    "id": "example",
    "knowledgeId": "k30",
    "title": "解题练习，两种情况",
    "items": [
      {"questionId": "q-example-start", "condition": "刚学解法，看懂却不会起步", "action": "看懂一个例题，紧接着自己试一道。"},
      {"questionId": "q-example-fade", "condition": "已能独立完成并解释同类题", "action": "逐渐减少示范，遇到新困难再帮一小步。"}
    ],
    "summary": "支持随当前困难调整：不会起步时给示范，熟练后留出独立尝试。"
  }
]
```

上述文字是待审拟稿，来源为既有k29/k30、四题及其反馈的编辑归纳；不是新研究或本应用效果结论。k29沿用guided-recall-2014/study的任务与即时结果限制；k30沿用study/worked-algebra-1985的基础概念、研究依赖和结果限制。不重新声称读了外部原文。

总结页两卡分别显示上述condition/action、**完整原题boundary**及“查看这题依据”；末尾显示summary和固定说明“这是给定情境下的编辑建议，不保证现实中的反应或学习结果。”不能只给简短总结而省略边界。

### 校验与类型

- 组title最长24、condition最长36、action最长60、summary最长100个JS字符串码元，均trim后非空但保存原字符串；按项目既有长度口径。严格对象键白名单、固定id/knowledgeId和四个questionId/顺序，不重复题、不跨知识配对。不接受通过同knowledgeId自动挑题。
- canonical校验确认四题存在、knowledgeId与组匹配、两个年龄相同且等于知识年龄，scenario关联仍由现有规则验证；不因source-checked就批准新增文字。合法结构不能证明总结与来源语义相符，仍需内容独立评审与真人签收。
- 在`family-schema.mjs`导出一个窄的纯校验辅助函数供library与runtime schema复用，输入组字段与引用解析器；用两组固定合同常量检查映射。解析器canonical按question.id找，runtime按unit.questionId找且须唯一，并核knowledgeId/age。不要为两组构建注册中心、可配置阶段语言或新引擎。
- `validateFamily`在contrastPilots存在时验证其结构及实际unit映射；库验证也在投影前检查canonical引用，避免先投影非法引用。旧无字段数据保持合法。
- `packages/family/src/index.ts`增加ContrastPilot/ContrastItem类型；Unit补充现有投影已提供但类型缺少的可选questionId/knowledgeId/scenarioId（保留旧测试/历史类型兼容）。试点解析时这些字段缺失不接受；`lib/family.ts` catalog增加可选contrastPilots。

## 3. 投影、导入与审核合同

`projectLibrary`只在canonical拥有contrastPilots时把它原结构投影到catalog，**不嵌入题目/来源副本、不派生答案或总结**；运行时使用questionId解析unit。无字段历史投影逐字结构保持，不默认填[]。

publicationIdentity自然包含新字段。通过现有importLibrary以当前revision作为输入原子导入，revision递增，新增/修改总结或编排导致contentVersion递增一次；无须改导入器、versionedRow或resetChangedSourceChecks。若基线确为rev57/v42且无其他并入内容，首次导入预期rev58/v43；实施时以实际基线为准，不硬编码或手调版本。四题ID/版本及全部旧知识、来源、故事、合作保持不变。

总结变化不会自动重置k29/k30已有核对记录，因为未改知识；必须在审核材料中明确“新增总结待核对”，不继承知识的source-checked作为总结通过证明。现有全库draft、manifest签收仍覆盖新文字。修改知识或来源后，组引用现值，仍需核对总结是否过时；全量审核包一起展开，不能自动改写总结。

`family-review.mjs`增加“条件对照试点（2组，非新增题）”部分，列出组id/知识/实际年龄、两个questionId/runtimeId、condition/action/summary、原题boundary及来源定位入口，并注明固定题序和编辑转化。以知识/题引用输出真实定位，不复制一套手写来源。实际内容与审核包使用同一权威字段。

新contentVersion沿用旧邀请/剧情不兼容策略；旧续玩重开和旧邀请降级仍可能发生，验收说明明确，本批不拆版本协议。当前v42待真人验收候选保持冻结，不拿v43覆盖其证据。

## 4. CMS暂只读维护与比较器必改点

CMS新增一个默认折叠“条件对照试点 · 只读”区块，最多两组；显示组文案、知识和题引用、对应边界/核对状态及“原知识核对不代表新总结通过”。使用textContent和现有openRow关联跳转保护，不加保存/新建/删除/排序/勾选通过控件。无字段显示“尚无试点”。保存别的条目、导入/导出完整保留此字段。

修改入口仍是**主线准备完整库JSON→既有CLI原子导入→检查/评审**。不让CMS手填整段JSON，不增加写入API。若在CMS改了被引用知识/题，校验引用契约照常约束；语义一致性不能由CMS承诺。只读区在保存/整库替换后刷新，旧导航回调受library/代次保护，dirty确认拒绝不得丢输入。

对`7b26adf`比较器只做以下增量，不改变报告schema或预算值：

1. `preflight`当前初始measure投影壳只列version/status/editor/rights/ages/units/stories/coop。**必须**在实际输入拥有contrastPilots时计入同位置catalog字段，计键、数组、组与文字全部节点/字符串，且在validate/project/identity前。缺字段不计空数组。`inspectJSON`已覆盖canonical，但不能以此代替投影计量。
2. 因仍放顶层字段，不加入七集合kinds，不改变entries计数、rootChanges或projection.metadataChanges协议；新字段作为完整字段diff显示，既有reportBuilder继续按完整前后值预扣节点/字节。添加精确一致回归，不能遗漏投影或先复制超限内容。
3. associations预检额外计contrast组knowledgeId及每item.questionId出现次数（正常共6项）；对畸形大items先逐项有界计量，不能等schema拒绝才管预算。无需新增来源闭包图；通过源→知识→题的现有影响与全量试点只读区核查，不扩展为课程依赖追踪。
4. 只改试点文案：rootChanges和projection.metadataChanges出现contrastPilots，四题unit diff不伪造变化、question计数不增，resetRelativeToBase不因此变化。来源变更仍按现有题上下文呈现，不声称比较器判断总结语义。
5. CMS changes-view已有通用metadata字段展示，无须新增类型/可编辑导航。若新增只读展示模块放tools/family-cms目录，manifest自动覆盖；schema、library、review、比较器、类型和adult页面均已在现有manifest范围。不得漏新增scripts辅助文件：如确需新文件必须显式纳入manifest；优先复用上述schema文件避免额外模块链。

两组最多六条关联，选择小顶层字段有意避免重做比较报告/编辑集合。这不是忽略计量，所有投影/输出预算仍有效。

## 5. 入口与信息揭示

入口只在toolUnits中四道已显式映射的题对应方法区域显示“换个情况试试 · 2题”。问题导航的直接方法卡也可显示；普通工具箱在展开方法后显示，不增加所有列表卡高度。由当前可见unit解析组id；按钮只带组id与该入口unitId，不接受任意题ID数组。

从第二题对应卡进入也从固定第一题开始，旁注“从第一种情况开始”。当前组年龄来自关联unit，练习页显示“9–12岁情境”或“12–18岁情境”；不修改用户年龄偏好。允许从既有跨年龄收藏进入，沿用其选择上下文，不把组年龄等同用户实际身份；普通当前年龄范围外不可凭构造按钮开启。

首题答前只显示中性组title、1/2、原题干/三个选项、退出；不显示items的condition/action、summary、第二题标题/题干/答案/依据链接。首题作答后使用本题既有完整答案/反馈/边界及本题依据，继续按钮为“换个情况试试”。第二题显示2/2，作答后按钮“对照这两种情况”。两题都至少尝试一次才进入总结。

**可保证的是不提前呈现第二题原文答案与新增对照总结，不能保证读者没有得到推理线索。** 原k29边界本就写“若词义还没懂，先解释再尝试”，k30也说明熟练后减少示范；保留这些边界和用户主动查依据的权利，不为了测验效果删改。入口之前用户也可能看过方法。它是有反馈的练习，不是盲测、记忆测试或独立能力测量。

仅把当前题的渲染数据传给新视图；第二题解析结果及组总结留在页面私有临时对象，到了对应阶段才赋给setData。离线包仍含全部内容，这只是UI揭示时机，不是保密或反作弊措施。

## 6. 临时状态、事件和生命周期

新视图`contrast`、`contrast-end`独立于原quiz/quiz-end。页面私有`contrastRun`存组、两题解析结果、launchAgePreference、当前index、phase与两题记录；只存在页面内存，无storage/patchState答题记录。phase限定choosing/feedback/summary；index只0/1。渲染data仅当前题、选项、已尝试反馈、token、index与最终总结视图。普通quiz的qi/firstRight/missed等不借给试点。

每题记录 `{firstPick, firstCorrect, currentPick}`，首次选择只在firstPick未设时写；重选可改变currentPick，不改首次结果。无需聚合分数，不显示“2/2掌握率”。总结可写“首次选择：…”和“后来选择：…”（不同才展示），后接原建议做法；仅为当前练习记录，不持久。错选/正确都可进入下一阶段。

事件以页面级单调`contrastEpoch`作为短期控件代次，不是用户id。所有试点按钮带当前token和index（入口带工具箱入口代次+unitId）；在每个接受的阶段变换、开始/结束、重选、切题、hide/show后旋转token，旧回调无效。需要校验token为当前整数、view、可见性、run存在、index与phase，不能仅凭选项'a'或view判断旧事件有效。

| 操作 | 守卫与状态变化 |
| --- | --- |
| 开始 | 当前可见tools、入口代次匹配、unit仍在toolUnits且有显式组映射；完整解析两题通过后才建立run。非法/缺失/跨知识组给可恢复提示并停在原工具箱，不改筛选或偏好。重复入口事件因view/代次改变无效 |
| 选择 | 仅choosing，id必须属于当前题；原子更新first/current与phase=feedback，旋转token；同一渲染代次的双击只接受第一下 |
| 重选 | 仅feedback，**答对也允许**；转choosing，保留首次/current记录，不清空首次结果；本轮反馈区域暂收起、可退出。要继续需完成本次重选再进入feedback（首次已有选择不等于当前phase已完成）；普通quiz行为不改 |
| 继续 | 仅feedback；index0转index1 choosing并清空当前渲染反馈，不显示组总结；index1且两题firstPick都存在才summary。双击或旧第一题按钮不能跳过第二题 |
| 总结 | 两张condition/action/原boundary、首次/后来选择、summary和各题依据。无“回退单题并改首次记录”；可“再练一次”建立全新run/代次、全部记录重置，或返回工具箱 |
| 依据 | contrast反馈只允许当前已尝试题；summary只允许该组两题。独立`contrastEvidence`守卫，不借通用evidence接受任意unit。navigateTo普通依据页，不传答题记录；失败不清run，仅提示可重试 |
| 返回工具箱 | 任何试点阶段均可；专用contrastBack校验token，清run/渲染/token，再view=tools并复用filterTools，保持原搜索/主题/收藏/问题范围/分页/expanded能保留的有效状态，不篡改年龄 |

新视图顶栏、退出、重选、继续、重练、依据全部用试点专用受守卫处理器（顶栏bindtap按view分支）；不能继续把试点顶栏绑定无token的普通back。原back/home/exit/tools/quiz/practiceUnit/openStory等任何**实际离开试点的程序路径**统一调用小的clearContrast（清数据并递增代次），不让旧run留到下一局。既有普通answer/nextQuestion只接受view=quiz，所以试点旧调用不应污染它们；试点旧事件进入普通quiz也必须失效。

onHide：试点可见标志=false并旋转token，保留run供依据返回/切后台，不清首次记录。onShow先needAdult；失败则保持不可见且清试点。成功后读取偏好：若实际s.age与launchAgePreference不同，清试点并回学习屋；**不是**与组年龄比较，避免跨年龄收藏返回时误退出。年龄未变时保留phase、选择、选项顺序、进度和总结，重绑新token。toggleLarge/favorite内部调用onShow也只重绑，不重开或洗牌。onUnload/exit清run；新页面无恢复入口。

显式changeAge沿已有patchState行为更新实际偏好后取消试点；即使年龄保存失败，也按用户离开动作清理，界面重新读取真实偏好，不假称已改成功。不改其他页面的年龄语义。

所有setData完成后的滚动回调捕获token+view，执行前再守卫；防止依据页/新题/退出后旧回调滚动错误页面。进入当前题和总结滚到顶部；重选滚当前选项；反馈滚当前反馈。示范、计时、贴纸、故事持久化均不触碰。

## 7. 文件合同与必要验证

实施文件集中在：canonical库（主线单写）；scripts/family-library.mjs、family-schema.mjs、family-review.mjs、family-changes.mjs；packages/family/src/index.ts与miniprogram/src/lib/family.ts类型；adult三文件；CMS index/app及必要局部样式/只读模块；对应tests。生成文件只经既有命令产生，不手改。无需改儿童页、剧情引擎、LocalState、分享编码、原子导入器、package依赖或服务权限。

必要回归按风险验证：

1. **旧库兼容/新字段校验**：缺字段投影身份保持；null/空数组/第三组/重复或交换题序/未知字段/缺题/年龄不符/跨知识/重复runtime解析均拒绝；两组及字数边界通过。只接受这四题和两知识的映射合同。
2. **原子导入和计数**：真实完整基线克隆临时导入，只添contrastPilots；revision/contentVersion增量正确、旧条目逐对象不变；重新导入相同内容仅revision按原合同变化，contentVersion不变；改summary使版本变化；旧运行ID映射保护保持。知识/题/场景/来源统计不增。
3. **比较器**：无字段→两组的root/projection metadata完整可见，units/旧关联保持；投影预估含新字段，关联预扣6项，畸形大items在既有资源预算前置拒绝；原COMPARE_LIMIT和报告字节预算回归保留，不为新字段放宽上限。
4. **CMS**：只读区正确显示两组及真实引用；其他保存不丢字段，导入/导出往返相同，取消导航保留dirty；旧回调不能打开新库，未开通编辑控件；新文本恶意标签为textContent。工具比较失败不得损害导出合同。
5. **页面两组全路径**：两题首次都错仍能到总结；错→重选对、对→重选错首次不变；未答/choosing重选阶段不能继续；重复选择/重复继续/第一题旧token/旧重选/退出后重开同组事件均无效；选项洗牌保持答案按id。
6. **揭示时机**：首题前后无第二题答案/新condition/action/summary渲染，第二题尝试前无summary；本题原边界完整保留。模板绑定与真实处理器模型验证只证明数据/条件，不冒称真实屏幕观察。
7. **生命周期**：依据返回、后台hide/show、字号onShow保留顺序/firstPick/currentPick；隐藏和unload不接受事件；偏好变更退出、跨龄收藏不暗改偏好；navigateTo失败可恢复；旧setData滚动回调无效；非法组仍可使用原单题。
8. **回归与构建**：现有随机4题、跨年龄收藏单题、错选继续、原首次正确计数、来源往返、工具箱筛选/分页、剧情旧恢复与两机分享规则保持。tests/family-pages补专用试点行为；mini-bundle实际输出离线载入一组、完成两题并看依据，另一组由定向覆盖；全量`npm run check`、包体实测、manifest/审核包同步后精确独立代码与新增文案评审。

测试不为了便利改掉旧四题答案/边界或把事件守卫短路；只读复用历史证据，新增投影和成人交互必须针对最终整合提交检查。新增审核文字必须在审核包中实际出现，不能只把JSON藏在源码。

## 8. 退出条件、整合顺序与未验边界

先提交此合同的正式版本给独立方案评审；实施前整合已审比较工具，针对其实际文件落增量，避免覆盖7b26adf的预算/安全修复。主线统一权威库导入和共享文档；成人/CMS同文件单写，不开新并行任务来争用。既有v42候选保持可人验的冻结身份，后续候选单独标明版本和摘要。

最小交付：只有两组入口和两题→总结的完整可退出路径；所有新文字有显式权威映射并纳入校验、投影、比较预算、CMS只读与审核包；普通练习不回归；检查与精确评审通过。没有满足这些条件就不能以新增入口或设计文件宣称完成。

UI安全STOP保持：禁止浏览器、原生工具和其他UI操作；事件模型、静态模板与VM不能证明实际大字/小屏排版、焦点、按钮可达、用户理解或趣味性。该缺口单列在候选验收中。真人需观察能否找到入口、说清哪项条件改变、是否理解为什么换行动、是否觉得重复；未有结果不推广到全库，也不承诺学习或关系改善。规模目标、真人签收、平台与真机门槛仍未完成。
