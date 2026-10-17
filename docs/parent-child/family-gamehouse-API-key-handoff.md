# 家庭游戏屋 · API key 新会话交接

2026-10-17，新加坡时间。原会话`01a14377-0b62-7ae3-b859-0e4b4f1ac7a1`（A:推进家庭游戏屋持续交付），host local。用户在账号迁移协调会话`01a148fb-adc4-7231-8fbc-b16ce37b7713`的2026-10-17收口要求已实际读取确认：完成最近里程碑、保存历史与状态、提供新会话prompt。此文件仅记录本项目，不包含账号密钥或真实AppID。

## 里程碑与目标

v43穿衣候选已交付：PR #64合入main `285d02535b9db5bedae5b1cdde40d748c0fc4555`，rev58/v43，96知识、164不同场景/原创题、91来源、100候选书/49节选/0全文。8个四回合情境、3类儿童游戏、6合作任务以及匿名离线核心保留。新增四种穿衣条件，旧条目逐对象保持。不是正式发布或真人验收。

总目标仍是持续研究、实现、验证并交付“一起长大·家庭游戏屋”，含100书实质研究、1000场景、2000–3000可核验知识、5000原创题；不得用同义题或书目元数据凑数。首版和长期目标见goal.md/status.md。停止本旧会话扩展是用户的迁移安排，不是目标完成或降低质量标准。

复杂规划优先Astra；其他任务可用6.1 Sol。用户授权并行研究/隔离开发、精确提交独立新会话评审与修复复评；检查和评审无阻断可提交、推送、PR合入，不直接强推main。保留明确发布边界，研究/代码评审不是真人签收。

## 本地目录和保留状态

所有操作显式指定目录；旧会话默认cwd是dev-runtime，不是本项目。

| 目录 | 收口时状态 | 处理要求 |
| --- | --- | --- |
| `/Users/johnsig/github/one-day-lab-family` | 主工作树，v43合并提交detached；唯一非提交修改`project.config.json`是真实AppID。后续文档合入可能只更新HEAD | 不读出/覆盖/提交该配置；本机artifacts是主要历史证据库 |
| `/Users/johnsig/github/one-day-lab-cms-review-queue` | 复用的隔离工作树，`codex/contrast-pilot`从v43合并点建立；只有本次交接文档补记，没有试点实现 | 使用前核对实际branch/status；可继续复用，勿因分支名字判定有代码 |
| `/Users/johnsig/github/one-day-lab-experience-v2` | 旧隔离工作树`codex/train-phase`，HEAD `c5b209a797450cb231d7ab2e5289a82f630d66fe`；仅本机`project.config.json` WIP | 保留，勿清理或复制真实AppID；不是下一次新内容基线 |
| `/Users/johnsig/github/dev-runtime/one-day-lab` | Git common repo所在旧工作树，`codex/release-evidence`/eb6dee1 | 不据默认cwd在那里开发，不清理旧成果 |

本交接文档及goal/status/validation补记通过独立的文档提交保存；没有应用、内容或依赖变化，manifest摘要继续沿用v43。文档合入后的main SHA应由`git log`/远程自查，不把旧应用基线SHA当最终文档HEAD。不要删除这些会话、分支、worktree、忽略目录或本机证据。未发现需要恢复的未提交产品代码。

## 有效交付与证据

| 批次 | 精确已审对象 | 合入/检查 |
| --- | --- | --- |
| v42厨房示范与视频通话 | 应用765431b4b4986ce592230498d248cfefee94e55e | PR #62，main4a680830；101项；包1094627 bytes，历史细节validation.md |
| CMS有界变化清单 | 应用7b26adf88250e743bba1394d4a6cc5e6f7c5e398；后续4a187ba仅证据文档 | PR #63，main0bb4556d6ef7e90b172c58aeb0aa3a7f84ccd67d；124项；PR CI39016105083、main CI39016182976 success |
| v43穿衣内容 | 应用4fdf9e2d2fff9f80818ba4cee592901f8c708f45；独立评审5bdcc2ecf8b05929f14e973b0f0c86ff4d0032bf；其后371bbefa仅证据文档 | PR #64，main285d02535b9db5bedae5b1cdde40d748c0fc4555；124项；包1119999 bytes；PR CI39017959436、main CI39018023732 success |

仓库`https://github.com/pcdqc/one-day-lab`，main。PR #63/#64已创建附件。`npm run check`包含内容校验、类型、所有测试及构建；不要无变化重跑。代码变更后才跑相关定向检查和仓库规定的完整check。

当前完整摘要：`08144ae59a7261ac3614c57735866577b9a8a5eefc3ae876670ac4ea7c108b8d`，58个manifest文件。以下文件均在`/Users/johnsig/github/one-day-lab-family/artifacts/`，受Git忽略但已实际保留：

- `family-review-v43-08144ae5.md`，727045 bytes；`family-packet-v43-rev58.json`。
- `dressing-check.log`；`dressing-code-review.md`（精确代码、导入重放、58文件与审核包一致）。
- `dressing-independent-source-review.md`；`dressing-parent-intake.md`；`dressing-review-input.json`（原审输入SHA53d792139478f23e64a4a843f78db1802cef4cc165c012bd044fcb226689c4f6）。
- `dressing-import.json`，实际导入输入；`dressing-delivery-before.json`，rev57/v42基线；`dressing-delivery-report.json`和`dressing-delivery-cli-report.json`均146264 bytes、逐字节一致。旧知识reset为空，新增2知识/4场景/4题/1来源。
- `content-next-v45.md/json`为原研究批次；不是另一个待导入批次，已被正式k95/k96采用。不要重复导入。
- `dressing-source-captured.txt`仅为本机留存官方工具正文，勿提交或发布全文。研究曾实读RCN公开页，后续主线/独立请求超时；双方改为实际复核同次留存原文并验证与指定原始工具输出一致，未把它写成第二次成功访问。正文L7–128共122行，正文SHAfc1a7be9b4d280483f3a3db9b092e932cbaac854d333f22f6e319ddb30d9551e；完整原工具块SHA5c2e726c7ea8c43daa93adc049422eab367c701058ea4deb80ce150b2e337a53。精确取证信息在文件头，仅必要时读取指定记录，不扫描/输出其他聊天或敏感字段。
- `library-changes-check.log`、`library-changes-code-review.md`、`family-packet-v42-changes.json`、`family-review-v42-changes-09c7015e.md`为工具批次证据。
- `contrast-pilot-design.md`（规划原artifact）和`contrast-pilot-plan-review.md`；权威实施合同在仓库docs/parent-child/contrast-pilot-design.md。

更早版本、书目研究和界面记录索引在research.md、implementation.md、validation.md、lessons.md以及artifacts；不要用最新计数抹去历史证据，也不要把旧题材签收沿用。

## 下一步已经决定，但尚未实现

按next-batches.md：先交付变化清单（已完成），再做两组既有条件题对照（方案已通过），最后有限构建体积验证（未实施）。对照只用k29的q-guided-blank/words与k30的q-example-start/fade，不新增题数，不扩成课程引擎；两组分别junior/teen，不能混成同年龄题组。

独立Astra对精确5bdcc2e的方案评审无P0/P1/P2，只允许进入实施，不是实现通过。新会话先读完整contrast-pilot-design.md。核心：权威可选contrastPilots；历史无字段投影不变；固定两组引用及总结严格校验；新字段进入真实投影、比较器预估/关联预算、CMS只读和审核包。成人独立临时run/代次，首次与重选结果分开，错了仍可继续/退出；依据返回、字号、跨年龄收藏、隐藏和旧事件必须正确。保留原题完整边界，不许承诺盲测或教育效果。

预定分工尚未派发：6.1 Sol负责schema/library/types/比较预算及对应测试；主线负责adult交互、CMS、审核包、权威JSON导入和共享文档。不同文件划分责任，主线统一整合。无新的实施子任务正在后台做这件事。引入内容后版本按真实基线计算，不硬写旧合同中的示例版本。

有限构建优化只验证现有esbuild的UTF-8/压缩，至少降低15%才采用；不新建后台或改变离线加载。此前体积估算不是5000题容量证明，原1.5 MiB仓库预算仍是硬限制。

## 任务、进程与恢复

本轮全部研究、规划和独立评审已经回报完成；内部子agent已结束，没有未完成的产品实施委派。已跟进的检查/构建/推送/合并命令均已退出；PR #64主分支CI已确认success。交接文档PR的CI如新会话时仍可见，以GitHub实际状态为准；不要因为旧观察超时重启任务。

独立会话索引（有工具可读时再读；不能依赖它们才能续作）：
- 内容比较代码：01a148e2-aed2-7621-a5e7-be7c142b0e4d，Astra，精确7b26adf通过。
- 穿衣来源：01a148e3-3ec7-7433-b715-3430165e2385，6.1 Sol，留存正文复评通过。
- v43代码：01a148fe-7885-77f2-ba89-e5bfd2746816，6.1 Sol，精确5bdcc2e通过。
- 对照方案：01a148fe-7b9c-7302-a795-5a90b2e5b80b，Astra，精确5bdcc2e通过。
- Astra规划：01a148cb-9abf-7d30-81a0-b243e84be16a，已完成两份合同。
- 内容研究：01a147fe-a066-7e01-8f90-57a54f54d862；书目研究：01a147fe-af09-7bc1-bdb6-baadb42b98ee；体验审查：01a147ff-1ba4-7e92-b912-278bb7000352，均已完成已派范围，勿自动重跑旧批次。

不终止未知系统/开发者工具进程，不重建失效预览，不删除原session日志。未创建周期自动化；收口时检查本机`/Users/johnsig/.codex/automations/*/automation.toml`，无本会话ID匹配项，没有暂停其他会话的自动化。旧持续目标按用户要求在此次收口后暂停等待迁移，不标为complete；结束前以goal工具实际回执确认paused，最终回复报告结果。新会话通过本文件prompt明确接续原范围；不要恢复旧会话自动循环或创建heartbeat。

## 边界与API key方式

新会话默认本地文件、shell、Git/gh和现有本地开发接口。它们是否仍可用须自查，不能凭本文件保证认证状态。不要读取密钥、输出完整配置、迁移cookie或复制登录凭据。尽量不调用cua_repl、Work browser、桌面UI或依赖ChatGPT账号的云连接器；若独立新会话评审工具不可用，保留已完成评审，核实可用的独立本地评审方式，不得把作者自查冒充新会话独立评审。

**原UI安全STOP保持**，不是API key迁移后自动解除。禁止通过浏览器替代通道、cookie/CDP/直接API等绕过已有安全阻断。旧v17二维码已过期，未生成新码；内部预览不等于正式发布。

需要用户、账号浏览器或外部平台的工作：真实微信开发者工具/小程序界面、有效预览、iOS/Android与实际分享、家庭试玩、头像/离线/字号真实操作；以及不同于编辑者的具名真人核对精确摘要的来源/权利/适龄签收、新主题类目/隐私/名称/平台审核和正式发布。用户表示可承担验收且有双端设备，但尚无通过记录。步骤见acceptance.md、acceptance-v43.md、acceptance-library-changes.md。不得复用旧“一日实验室”签收或擅自扩大账号权限。

来源访问：403/429/captcha即整资源STOP，不换路由/工具；普通超时有限尝试后停止当次读取。已知STOP包括NHS justonenorfolk服装页reCAPTCHA，以及书目020/025/047/057/058/059/087/088/090的既有受阻资源，具体URL/范围见research及原研究artifact；不要泛化为这些作品所有合法资料均被禁止，也不要重扫被STOP的同资源。候选书49节选/0全文不是100书完成。

## 新会话先做的核验

```sh
cd /Users/johnsig/github/one-day-lab-family
git status --short
git log -4 --oneline
git worktree list
gh pr view 64 --repo pcdqc/one-day-lab --json state,mergeCommit
gh run view 39018023732 --repo pcdqc/one-day-lab --json status,conclusion,headSha
```

先读项目及适用上级AGENTS，再读goal/design/research/implementation/validation、operations、lessons、status、本文件和contrast-pilot-design。不要输出project.config.json。比较真实工作树与远程后选择干净隔离分支；保持主候选和AppID WIP。

当前124项检查已有效，无变化无需再跑。对照实施时先按合同补有意义的定向覆盖；整合后运行`npm run check`、`npm run family:packet`、`npm run family:review`，核对真实统计/摘要和包体，再精确提交独立评审、必要修复复评、PR/CI合入。不要手改generated-content.ts或绕过importLibrary直接定版本。

变化命令：`npm run --silent family:changes -- --before /完整本地基线.json --after /完整本地候选.json`；无默认Git/联网/写入，超限不能通过删引用绕过。正式库只经`npm run family:import -- /完整候选.json`原子导入；编辑先用副本，canonical由主线单写。

## 可复制的新会话prompt

请接续“一起长大·家庭游戏屋”，先读取`/Users/johnsig/github/one-day-lab-family/docs/parent-child/family-gamehouse-API-key-handoff.md`，以及项目和上级AGENTS、goal/status及其指定文档。旧会话01a14377-0b62-7ae3-b859-0e4b4f1ac7a1已在v43/PR #64里程碑收口，总目标未完成。先核对两个隔离工作树、AppID WIP、Git/远程与已完成证据，保护配置和全部历史；不要重跑有效检查或重复导入穿衣内容。为本新会话接续原持续目标，不创建定时自动化。然后按已通过独立方案评审的contrast-pilot-design.md实施两组既有条件题对照，复杂规划用Astra，常规可用6.1 Sol；允许分文件并行，主线统一权威库和整合。复用本地文件/shell/既有本地接口，尽量不用Work browser、cua_repl、桌面或账号云连接器；原UI/资源STOP不解除，不用cookie/CDP/直接API绕过。检查、精确独立评审和CI通过后可按既有授权提交推送PR合入；真实界面/家庭/双端/分享、具名真人精确内容签收及新主题平台审核仍单列，不能虚构或正式发布。持续推进有价值工作，先把可独立完成的交互交付，再按next-batches推进有限构建验证和高质量内容规模目标。
