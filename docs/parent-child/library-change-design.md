# 内容库变化与证据影响清单：最小实现合同

2026-10-17。供独立方案评审和6.1 Sol实施。只涉及本机CLI与CMS只读对比，不含实施或批准结论。

## 1. 基线、范围与关键决定

实读实现基线：本地HEAD `765431b`；当前正式文档有主线未提交修改，本文未修改这些文件。已核对 `scripts/family-library.mjs`、`family-import.mjs`、`family-content.mjs`，CMS app/server/index及现有CMS事件模型测试。UI安全停止保持；未使用外网/UI，未读取AppID配置。

实施基线固定为PR #62合入4a680830a73fa25aad346f43295814765ded7a0d；该提交相对上述实读765431b仅文档变化，应用实现相同。主线复用既有干净CMS工作树，研究与冻结候选保持在家庭主工作树。

本批交付：一个浏览器/Node共用纯比较模块，一个只读CLI入口，CMS一个默认折叠的变化面板。对比两个**各自校验有效**的库，不要求相同revision，不执行导入、不预测可导入性、不自动合并、不改核对记录或签收，不调用Git，不增加后端接口。教学配对和构建压缩明确不在本批。

当前实现需沿用的事实：

- `versionedRow`忽略version/note/readiness/verification/checkedBy/checkedAt判断知识等条目内容版本；但这些字段在对比中仍须可见。
- `resetChangedSourceChecks`会修改传入draft并返回受影响知识Set；来源比较忽略checkedAt、空串、空数组等，沿**当前draft**的dependsOn传播。新来源、删除来源不直接成为其种子；新知识不进入该失效集合。
- `projectLibrary`把题目的boundary投影给用户，而非自动继承知识boundary；来源位于投影的独立sources集合。来源文案改变不保证unit对象也改变。
- CMS保存只改内存库，revision/contentVersion不会按CLI规则递增；导出也不意味着写入仓库。成功导入会替换内存库，迟到启动响应不能覆盖它。
- manifest已经递归包含整个`tools/family-cms`，但scripts使用显式清单。

## 2. 文件边界与公开接口

新增 `scripts/family-changes.mjs`：无fs、DOM、fetch、时钟、随机数或Node专用导入。只依赖`./family-library.mjs`的`validateLibrary`、`projectLibrary`、`publicationIdentity`、`resetChangedSourceChecks`。

接口：`compareLibraries(before, after)`同步返回报告；输入必须是可由JSON表示的完整库快照。内部先分别校验，再计算。校验失败抛带固定code、side、有限诊断列表的错误，不返回部分成功报告。验证器因畸形嵌套结构抛异常时也转为“该侧不是有效库”，不泄露输入片段或调用栈。不修改输入，不在输出保留可修改输入的对象引用。用深冻结输入验证这一契约。

新增 `scripts/family-changes-cli.mjs`：参数、受限本地读取、JSON解析、结果输出；直接运行才执行，import无副作用。增加 `family:changes` npm脚本。

CMS新增一个小展示模块 `tools/family-cms/changes-view.mjs`，只构造DOM；app.js持有基线与当前库并调用纯比较。无需事件总线、通用diff框架、版本仓库或可配置插件系统。server只增加 `/family-changes.mjs` 和 `/changes-view.mjs` 两个静态白名单路由；前者的相对`./family-library.mjs`解析复用既有路由。

## 3. 报告结构与确定性

报告schema固定为1，顶层包含以下字段（名字可按此直接实现）：

| 字段 | 合同 |
| --- | --- |
| `schemaVersion` | 报告协议1，与输入库schemaVersion分别表述 |
| `before` / `after` | 仅schemaVersion、revision、contentVersion；不含本地路径、文件名、时间戳、签收者 |
| `sameSnapshot` | 对完整输入做对象键排序、数组原序的结构相等；不是revision相等判断 |
| `rootChanges` | 除七个集合外的顶层字段变化；版本、editor、rights、ages等不丢失 |
| `collections` | books/sources/knowledge/scenarios/questions/stories/coop固定顺序，每类含rows和order变化 |
| `projection` | 下述真实应用投影比较 |
| `impact` | 来源关联、相对基线重置集合、当前核对状态分离的只读结果 |
| `questionContexts` | 受影响题的前后边界和关系上下文 |

比较规则：

1. 对象键递归按Unicode码点顺序排序（明确比较函数，不用依系统locale变化的localeCompare）；字符串原样比较，不trim、换行归一、NFKC、忽略标点或做近义判断。`null`、字段缺失、空串、空数组均不同。不会把这些报告差异等同于核对失效。
2. 七个集合按稳定id配对，报告行按id排序，`kind`为added/removed/modified。id改名显示删除+新增，不猜测重命名。原集合顺序另以`order:{before:[ids],after:[ids]}`记录，仅顺序不同时出现；不因为按id配对漏掉可能影响抽题或投影的顺序变化。
3. 行内以**顶层字段**为最小diff单位，字段名排序。`supports`、`options`、`rounds`等数组作为完整字段前后展示，保留顺序，不创建复杂路径匹配器。`fields`项为 `{field,beforePresent,afterPresent,before?,after?}`，不存在侧省略value；新增/删除行同样展开其字段，不额外重复整行。
4. 行`version`及工作流字段也列出，界面标“版本/编辑记录”；这只是字段类别，不能据此称其余字段全部影响应用。来源checkedAt虽被重置规则忽略，在真实投影sources中可能改变，必须据投影实际比较。
5. 根字段变化同一格式；不忽略未知JSON字段，不把未知字段视为受支持编辑能力。输出只读展示，禁止回写。构造对象使用安全键处理，不能用不受控字段名污染原型。
6. 报告无当前时间、绝对路径、随机id。相同输入多次运行JSON逐字稳定；交换对象键顺序不生变化，交换数组顺序能显示变化。

本批不引入浏览器异步哈希。报告中的revision只是库声明，**不是快照唯一身份或发布摘要**。CMS另显示页面会话基线编号/当前保存代次；CLI对显式输入文件比较。报告固定提示“仅比较所给两个快照；不是manifest签收包，不验证它们来自同一版本链”。sameSnapshot用内容比较，不靠版本号。若需长期归档，主线将报告与既有精确manifest一起归档，本工具不生成新的签收协议。

### 应用投影

调用真实`projectLibrary`各一次；以`publicationIdentity(before) !== publicationIdentity(after)`取得`projection.changed`，不自行删版本字段或模拟导入升版。

projection同时报告catalog除units/stories/coop外的顶层变化，以及units按运行id、stories按id、coop按id、sources按id的行和order变化。复用上述比较函数。`unit`报告带questionId方便回源。因此“仅contentVersion改变”会显示metadata变化，“仅来源描述变化”会显示sources变化而不是伪造unit变化。

CMS内存尚未升版时，投影仍按其真实contentVersion计算；提示“当前内存投影，CLI导入后的版本由导入器决定”。不要调用importLibrary、强加版本规则或把projection.changed解释成已发布。

## 4. 来源依赖、删除与核对状态

必须区分两个独立输出，不混成一个红色“全部待审”列表。

### A. 关联变化范围（导航，保守列出）

种子是sources中added/removed/modified的id，**包括仅日期变化**；每个种子带变化kind及字段名。来源顺序变化不成为种子，仍由diff显示。

对before、after**分别**建立反向dependsOn邻接：若B.dependsOn包含A，A变更时沿A→B继续。visited Set保证环或菱形关系只访问一次；不串接两个快照的边制造从未存在过的路径。对每个种子分别计算两个快照中的可达来源（包含该侧存在的自身），输出分侧sourceIds、knowledgeIds、questionIds、storyIds，按id去重排序。

- knowledge：任一supports条目引用可达source即纳入，supports/limits/contradicts都包括，并在上下文保留relationship；不能只遍历支持关系。
- questions：引用该侧知识id的题；来源影响时即使题目对象不变也列出。
- stories：sourceIds直接引用任一可达来源，或unitIds引用该侧受影响知识。这里canonical的story.unitIds是知识id，不是运行题id。分清这两个原因，避免声称剧情正文必然改变。
- scenarios不推断科学影响；由题目上下文链接其scenarioId，以及集合本身的字段diff供查阅。coop没有对应来源关联则不凭主题猜测。

界面标题为“按已记录关联可能需要查看”，明确“日期变化也列关联；不代表记录失效或证据独立”。依赖未记录不代表没有依赖，不做文本相似度补边。

**来源删除**：两个有效快照允许after已经移除/迁走旧引用。removed种子在before保留所有旧关联，after可达集合为空；同时受影响的存续知识修改、来源迁移会由自身diff或其他种子显示。旧关联链接为只读历史，不能误开当前同id新对象。若after仍有悬空引用，它本身无效，拒绝完整比较并提示校验问题；不为了画删除图放宽validateLibrary。删除和新增不会自动被列为现有重置规则的来源种子，不能改写该规则来迎合报告。

### B. 现有规则推算与当前状态

仅执行一次 `resetChangedSourceChecks(structuredClone(after), structuredClone(before))`，取返回Set为`resetRelativeToBase`。这忠实反映“把after相对before按现有规则处理时会重置哪些旧知识”，包括知识本身变化；不复写sourceContent或versionedRow判定逻辑。绝不把这份被修改的副本传给投影、CMS或输出当前状态。

每个相关知识另从**未经修改的after**读取verification/checkedBy/checkedAt，缺失表示after已删除。新知识单列added状态；其核对字段不被此报告自动批准或重置。报告说明：相对基线有变化但当前已记录核对，可能是期间另行复核；本报告不能验证该记录真假，也不应再次改成needs-review。当前needs-review总数不能拿resetRelativeToBase长度代替。

不要求变化来源日期就失效，也不把人工重新填写核对字段等同真人发布签收。删除影响导航与resetRelativeToBase不一致是两个用途的预期差别，须有专门测试。

## 5. 题目、知识与实际边界上下文

questionContexts取以下题id并集：题目新增/删除/修改；前后关联到变化知识或变化场景的题；来源关联变化范围中的题；实际投影unit发生变化的题。每个id含before/after两侧，可不存在。

每侧仅给：questionId/runtimeId/title、knowledgeId及知识boundary、scenarioId及场景constraints、题目boundary、实际projectLibrary unit.boundary、知识supports完整关系（sourceId/relationship/locator/summary/boundary），及每份相关source的title/evidence/access/locator/boundary/dependsOn。已有原文可通过行diff和编辑入口查阅，不重复整库JSON。

这是“知识边界／题目边界／应用实际边界”并列，不做包含检查、语义正确性判断或自动同步。source全局边界与support针对主张的边界分别标明。来源正文改变但unit字节未变时，仍可看到来源层变化。删除题只有历史侧；当前题可沿现有openRow跳转，仍须遵守未保存编辑的确认保护。

## 6. CLI参数与读取/退出合同

唯一命令形式：`npm run family:changes -- --before <本地JSON文件> --after <本地JSON文件>`。只支持另一个独立`--help`模式。不加默认canonical路径、stdin、Git ref、URL、目录扫描、--write、--apply、--approve或--output。

- 两路径均显式提供、可相同，按调用者cwd解析；允许用户指定的本地快照，拒绝URL和非普通文件。文件上限每份32 MiB，与CMS一致；使用受限读取，读取后再确认实际字节长度，避免只依赖可能过时的stat。符号链接可解析到显式指定的普通文件，不跟随目录递归。
- 解析/校验两份输入后才构造完整输出；任何失败不输出半份报告，不创建临时库、锁、投影或产物。读取期间外部文件可能变化，不保证文件系统事务；报告只代表实际读取并校验的两个内容。不得暗示Git祖先关系已核实。
- stdout只输出完整稳定JSON加换行。差异存在和无差异都exit 0，`sameSnapshot`供调用方判断。参数、读取、大小、解析、校验失败exit 2，stdout空，stderr给固定错误code、before/after侧和简短中文说明；不输出JSON解析原始异常片段、文件正文或绝对路径。`--help` exit 0。
- 初版错误信息限错误类别及数量；需要详细编辑诊断时使用既有校验入口，避免validateLibrary把用户输入的畸形id写进终端。开发测试可检查结构化错误，不用打印原始输入。
- 无shell子进程、远程Git、联网、签收读取或平台配置读取。终端JSON转义U+0000–001F、ESC、U+007F–009F和双向控制字符，保留JSON解码后的实际值；不能让恶意内容控制终端。报告可能包含作者/AI核对者编辑字段，限定为用户选择库中的既有资料，不额外读取系统身份、环境变量、凭据、AppID或用户活动。

## 7. CMS比较基线生命周期

面板命名“本次会话变化”，默认折叠。顶部常显基线来源（“启动读取的本机库”或“首次导入文件”）、两侧revision/contentVersion、当前保存代次以及“未保存表单不计入；未写仓库；不是签收”。**最小版不提供切换基线按钮或额外文件选择器。** 比较任意两份库用CLI。

新增状态：`comparisonBase`为深拷贝只读快照，`comparisonBaseOrigin`；`changeEpoch`单调增加，每次接受整库替换或保存成功递增。不要把library可变引用作为基线。无需时间戳、持久化或localStorage。

| 事件 | 基线与报告行为 |
| --- | --- |
| 启动未完成 | 无基线，面板说明尚未载入；不能显示零变化充当已完成读取 |
| 首次启动读取成功且尚无成功导入 | comparisonBase=该快照深拷贝，library沿原流程载入，报告零变化 |
| 首次成功文件导入早于启动，或启动失败后首次导入 | 基线=首次导入快照深拷贝，明确“首次导入为起点，未与仓库比较”；迟到启动响应继续按现有imported守卫完全忽略，不偷偷换基线 |
| 普通/剧情输入、切回合、切条件 | 不变更基线或已保存报告；面板明显提示仍有未保存输入；不调用readRow/collectStoryText，不保存或丢弃表单 |
| 保存成功（普通或剧情） | 基线保持；以新library重算报告，变化可累积或撤销；保存失败保留既有报告和输入，提示未保存状态 |
| 取消剧情修改/确认放弃表单/拒绝切换 | 基线保持，报告仍只比较已保存library；取消不能清空此前其他条目已保存的变化 |
| 已有基线后，成功确认导入另一整库 | 基线保持，当前library按现有逻辑替换，报告表示会话起点→新库；标明这是整库替换后的当前快照。不同revision也可比较，不承诺可导入仓库 |
| 选择文件后取消确认、无文件、超限、解析/校验/读取失败 | 基线、library、当前报告和已保存状态不变；不在确认前提交新基线 |
| 多个异步文件读取 | 沿用importRun：只有最后有效读取可替换library、递增changeEpoch和更新报告；过时成功/失败均无副作用 |
| 导出成功 | unexported按原行为清除；基线和变化保持。下载不代表仓库接受，不能显示为“已同步/已签收” |
| 浏览器刷新/关闭后重开 | 原beforeunload保护仍适用；新页面新会话，从实际重新读取的库建新基线。明确旧内存基线不会恢复。不增加局部重新加载按钮 |

初版在renderSummary之后同步重算报告（已有校验限制库大小），面板折叠时只渲染摘要；打开后按集合/条目details延迟创建字段DOM，避免一次插入全库前后文本。不设置省略后永远无法查看的截断：长字段可展开完整文本。打开/刷新报告不能改变dirty、unexported、选择、过滤条件、表单输入或焦点。

新导航按钮捕获changeEpoch与library引用，过时回调直接无效；成功跳转使用既有openRow，不另写放弃输入逻辑。removed和只有历史侧的条目只展示文本不跳转。当前coop无CMS表单，显示只读，不伪造编辑入口。面板出错显示“无法比较”，不能显示“无变化”；已保存库照常可编辑/导出，不由对比组件改库。

取消文件选择并不终止此前已开始的读取，这是现有importRun语义；本批不扩大修改它。只有真正选择另一个文件才递增run。相应文案与测试不要许诺取消选择能取消上一次待决导入。

## 8. 转义、安全与manifest

- 展示全部采用textContent、createElement及安全value赋值，不用innerHTML、模板拼接HTML、eval或内容生成的事件。字段路径/id都当文本，不拼CSS选择器。JSON格式文本也是文本节点。
- 来源URL只作文本或沿用既有明确链接规范；本面板不自动外访、预加载、取缩略图或请求来源。新功能不上传报告、不持久记录编辑行为，不追加网络端点。
- 保持server仅127.0.0.1监听、Host校验、GET白名单、CSP与no-store；无任意文件路径路由。HTML脚本字段应原样显示，不执行。对超长diff用折叠减少DOM，不暗中丢数据。
- `scripts/family-changes.mjs`与`family-changes-cli.mjs`应明确加入manifest脚本清单；CMS展示模块已被目录递归纳入，不重复列入。两者参与审核材料解释/交接，不能漏掉新增实现。package.json改动也已在清单。
- manifest变更会使精确摘要变化，即使手机内容投影和contentVersion不变。应重冻当前审核材料，不自动升内容版本、不改签收协议、不沿用旧摘要签收。测试要验证新文件在清单且内容变化会影响摘要；不硬编码文件总数。
- 本批不把diff输出或历史快照本身加入manifest；现有全量审核包继续为正式审核依据，差异面板只是导航。正式库/schema和生成文件不因本工具而改变。

## 9. 必要回归与验收

新增纯比较测试文件；复用现有CMS事件测试替身，不新建通用模拟器。完成前运行定向测试及`npm run check`，以下为拟执行要求，本设计未运行这些测试。

1. **确定性与只读**：相同快照、相同revision不同内容、不同revision相同业务内容；对象键重排不误报，数组/集合顺序有报告；新增/删除/可选字段缺失、中文空白和复杂rounds；深冻结输入，输出引用隔离；连续调用一致。
2. **真实边界**：只改知识boundary时题目boundary不被覆盖；题目边界独立变化进入unit；来源文案变更能体现source投影而不伪造unit变化；只改books研究记录投影不变。使用小型有效夹具及当前库克隆断言，不硬编码当前总数量或最新版本。
3. **来源影响**：A→B→C、菱形、校验器允许时的环（若不允许则断言拒绝）、limits/contradicts；关系前后断开不能产生跨版本假路径；未关联来源；added源、移除并清理引用的源、非法悬空引用；剧情direct source和knowledge两种关联；仅checkedAt的关联导航存在但重置Set为空。
4. **核对语义**：报告Set与对独立克隆调用resetChangedSourceChecks的返回值一致；已在after重新标为source-checked的条目仍保留真实状态，不被对比改写；新知识、编辑备注、核对日期差异分清。不要测试成“报告会替用户重新核对”。
5. **CLI**：子进程测有效有差异/零差异均0；漏参/重复参/未知参/URL/目录/超限/坏JSON/坏库exit2且stdout空；失败stderr不含输入诱饵文本；控制字符输出不产生终端控制；运行前后输入字节和无新增库/锁/投影不变。临时夹具只写测试临时目录。
6. **CMS**：启动迟到、首次导入、取消/失败、连续导入逆序完成、已有基线后整库替换、普通保存/剧情保存、未保存编辑、取消、导出后变化保持、刷新新会话；旧按钮epoch失效；知识/题/来源跳转继续受dirty确认；打开面板不读取表单或修改状态。恶意HTML按纯文本展示。
7. **路由/manifest**：新增白名单模块可读、现有拒绝非GET/非法Host/任意路径继续成立；新文件纳入manifest；canonical、投影、内容版本保持不因工具运行而变。避免为此重跑来源研究或整套历史独立评审。

真实CMS布局、展开长字段、键盘/焦点与真实浏览器性能仍未验。UI STOP期间只能完成纯逻辑和事件模型验证并交内部候选，必须单列盲点；不得以模型DOM通过声称实际UI通过。

## 10. 执行顺序和退出条件

1. 固定本合同对应提交交独立方案评审；解决具体发现再实施。设计评审不代替真人签收。
2. 先纯模块和针对风险的夹具，再CLI与manifest，最后CMS最小接入。不要顺手改resetChangedSourceChecks语义、版本策略或CMS已有编辑器结构。
3. 主线统一整合、完整检查、精确代码评审和受影响操作文档更新。内容研究和厨房线可独立，但同一个app.js/共享证据不并写。本计划本身不创建任何任务或会话。
4. 最小完成为：两个有效快照能得到确定、准确且无写入的变化导航；来源旧/新关联与核对状态区别清楚；CMS基线不会被保存/导出/迟到读取偷偷重置；必要检查和独立评审通过，真实UI缺口被准确保留。

没有自动合并、自动签收、Git版本浏览、差异报告批准按钮、远程服务、复杂图可视化或学习效果声明。规模目标、真人内容审核、家庭与设备验证均未因这份设计或该工具完成而完成。
