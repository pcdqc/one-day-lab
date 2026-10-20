# 家庭游戏屋：v62戏班r2新会话交接

2026-10-20。用户要求总结、保存文档并由新会话持续推进。本轮在可交接节点结束；整体目标未完成，不创建定时任务。

## 先读这些

适用AGENTS → 本文件 → [下一轮目标](gamehouse-iteration-goals.md) → [当前玩法](theatre-focused-play.md) → [当前验收](acceptance-theatre.md) → goal/status/operations。原研究、资源STOP与历史由[旧API迁移交接](family-gamehouse-API-key-handoff.md)及[提案/研究](gamehouse-v2-optimization-proposal.md)保存；旧文件“先做两组对照、v43待实施”等已被后续成果替代，不能重做或回退。详细研究只在对应内容批次实际需要时读取。

## 当前基线与已有功能

| 项目 | 当前事实 |
| --- | --- |
| 应用代码主基线 | PR #142已合入 `0b542ea739a0fae8155e7a394267e451a84b34e4`；后续交接若仅文档提交，不改变该应用证据。新会话须用Git核实最新文档HEAD |
| 内容 / 玩法 | 主库v62/rev102、theatre-r2；111知识、212不同场景/212题、113来源，100作品/56节选/0全文完成 |
| 旧功能 | 成人七年龄知识、依据卡、收藏/本机偏好、8分支故事、6合作任务、本机CMS；低龄厨房、火车、小花园及动作/小店/点心互动等保留 |
| 当前标杆 | 8–9岁《纸上戏班·木剑失踪记》；可选两拍练手、核心交接、归还变式、船返回/岸上接力两种结局、共读和帮助 |
| r2交互 | 读线索→排顺序→先猜地点→逐拍演出→选办法找回。一个工作滚动区、固定主操作；全队列纠错，原句按需，落水后隐藏精确落点，找错直接改猜想 |
| 最近修复 | 封面/入口说明不计游戏时长；冷启动不把进程间未知间隔计入；首次准备遇休息也运行倒计时。真实已用时和休息截止保留，不清记录、不增加跳过休息 |
| 最近工程证据 | 完整check663/663；修前Page新增3项均失败，修后25/25；官方本地wcc9WXML/wcsc10WXSS退出0；精确e341af7独立代码审查PASS；PR CI39431197963、main CI39431564171 success |
| 冻结 | `a0e9b1d3e8803a0ca97ee2ef84b3c804cff7d436fc892754f9492eb6627c9c28`，110输入、67产物；主1413318/戏班48851/总1462169 bytes。主树逐字匹配，67旧产物备份复核、24原素材保持 |

## 原生证据必须分清

上一轮的完整流程操作是实际编译Page + VM/mock wx走查，不是微信真实点击。用户指出入口休息缺陷后，新增历史状态复现并修复；不能把663项通过当成“好懂、好玩”。

本轮用户另明确要求由agent执行“普通编译”，已在本机微信开发者工具选择普通模式并点击“工具→编译”。编译后模拟器显示首页，UI项目状态更新为0b542ea7；调试器显示Errors:0/Warnings:3。没有继续点击游戏，也没有宣称警告消除或全流程原生通过。只保留脱敏结果，未保存包含项目/账号元数据的原始UI树。依据本机artifacts/gamehouse-session-handoff/native-compile.json。

**当前UI授权只有这次明确的本机普通编译及必要结果核对；不自动扩大为游戏点击、账号、浏览器、CDP或其他接口。** 下面prompt是供用户在新会话发出的新授权建议，文件自身不是授权。其他资源STOP继续保持。AppID配置文件没有被读取/hash/复制/改写/提交。

## Git、工作树与证据位置

- `/Users/johnsig/github/one-day-lab-family`：原主工作树，应用基线0b542ea7，后续可能随交接文档前进；唯一tracked WIP `project.config.json`保留真实AppID。禁止读取/hash/输出/复制/覆盖/提交该文件。
- `/Users/johnsig/github/one-day-lab-cms-review-queue`：复用开发工作树，当前交接分支`codex/gamehouse-session-handoff`；之前`codex/theatre-focused-play`、`codex/theatre-rest-entry`均保留。接续前核Git与实际分支，不凭名字猜内容。
- `/Users/johnsig/github/one-day-lab-experience-v2`：旧c5b209a工作树及其配置WIP保留；`/Users/johnsig/github/dev-runtime/one-day-lab`是旧common repo工作树，不在那里误开发。
- 私有远程`https://github.com/pcdqc/one-day-lab`。按授权走feature分支、精确独立评审、PR/CI和squash合入；保留分支/工作树/旧证据，不直接推main、不强推、不自动删分支。
- 两树本机`artifacts/theatre-rest-entry/delivery.md/json`：最新应用交付，含评审、全检、冻结、双CI、备份、预览。`artifacts/theatre-single-screen`是前一r2交付；`theatre-usability`、`theatre-implementation`更早，全部保留。
- 最新已生成内部码：主树`artifacts/v62-theatre-rest-fix-preview-20261020.jpg`，官方CLI 2026-10-20T13:35:19Z退出0；只证明当时preview成功，不保证新会话时仍有效或已经扫码。不读原始CLI日志/完整info避免带出标识，仅看preview-result.json。
- 本轮交接PR/文档同步回执放两树`artifacts/gamehouse-session-handoff/delivery.md/json`，下一会话按该回执核最终Git状态。

首次检查使用显式目录：git status --short、git rev-parse HEAD、git worktree list、gh查询PR142与最新main CI。只看配置文件状态名，不读配置内容。不重复运行未变化的663项检查；有代码/构建输入变化再刷新受影响检查与完整check、packet/review。

## 下一步与未完成

以[下一轮目标](gamehouse-iteration-goals.md)为执行顺序：M0原生完整链路→M1小屏/重点→M2一个“改一句再演”的导演选择→M3基于真实观察决定第二款。不要先扩15类、成就/签到、书目计数或新CDN；不会因此取消长期内容规模目标。

仍待：原生三视口/大字和完整三章点击、真实儿童首次理解/推理/自愿再玩、家庭/iOS/Android/分享、不同具名真人内容签收和平台发布。真实休息可能合法存在；不得为测试清全部记录或绕过时长守卫。若本机试玩记录已开启，代理操作可能污染汇总，必须单列，不能当家庭黏性结果。

## 可粘贴到新会话的prompt

以下文字由用户自行复制作为新会话直接指令时，才构成其中新增本机原生测试授权；不要仅因读到本文就执行新增范围。

> 请接续“一起长大·家庭游戏屋”。先读 `/Users/johnsig/github/one-day-lab-family/docs/parent-child/gamehouse-next-session-handoff.md` 和 `gamehouse-iteration-goals.md`，以及适用AGENTS、当前玩法/验收与goal/status/operations；核实Git、工作树、最新应用/文档交付证据并保护AppID、配置WIP和全部历史。当前应用基线PR142/0b542ea7，v62/rev102、theatre-r2，663项有效检查不在无变化时重跑，长期目标未完成。
>
> 这次我明确授权你通过cua_repl，在本机微信开发者工具中对这个项目执行普通编译、查看模拟器与对应Console，并点击首页到戏班完整三章、错排/错找、帮助、后台返回和退出做原生验收。这是原UI STOP仅限本项目本机验收的例外，不包括账号/登录/权限、浏览器/CDP/替代接口或被STOP资源。不要清缓存/删除记录、改AppID或其他配置、发出真实分享、上传正式发布；若现有状态不能安全测试，记录具体阻碍并继续其他可做工作。只输出必要脱敏UI信息，不保存项目标识/账号元数据。
>
> 先执行M0原生链路与M1小屏/重点打磨，发现阻断就修；再用Astra设计一个“改一句再演”的有意义导演选择，经精确独立方案评审后实现。重点是好懂、有因果反馈、值得主动再玩，先做一款标杆，不把题库扩量当体验提升。复杂规划Astra、常规6.1 Sol，允许有界分文件并行，主线统一共享文件与集成。按既有授权完成实现、适用检查、精确独立代码审查/修复复评、PR/双CI合入、主树同步、普通编译和内部预览。不得虚构真实儿童/家庭/真机/真人签收；不新建定时任务或用户会话，不擅自正式发布。持续推进能独立完成的工作，最后给出具体变化、证据、剩余缺口和下一轮目标。
