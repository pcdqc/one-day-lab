# 《小小平衡台》实现候选与验收账

2026-10-23；`balance-contract-v1`。**独立首次方案PASS；六关实现与本线工程/模拟检查就绪；共享注册、真实原生、独立首次代码审查、96分和真人证据仍缺。** 本候选将按`implementation-review-manifest.json`冻结，交父线后的影响文件只按明确反馈解冻。本记录不宣称整款交付完成。

## 授权、版本与责任

- 树 `/Users/johnsig/github/one-day-lab-balance-workshop`，分支 `codex/balance-workshop-six-levels-20261023`；基线及当前HEAD均为`aeedd1f66b0f9455abe0f60d3eb1d1d1e29f2a41`，本线没有commit/push/PR。
- 父线转交独立方案审查：会话`01a1647d-f1c2-7d11-a618-6671bdf974b4`，turn `01a1647d-f9cc-7c02-9692-f60b1317a327`；`astra-plan-review-01/review.md`结论PASS、0P1/0P2，只覆盖方案。`plan-pass-receipt.json`是父线回执，不能转作代码/原生签名。
- 获批方案SHA256仍为`1c9402a35d1c9655b9f39ac8ccbb6e66793328a5bff19eb6c01f5013a345f9b9`，未改变六关合同；[方案](balance-workshop-plan-20261023.md)顶部是原审查时状态，现行方案PASS证据以父线回执为准。
- 原方案阶段验收账保存在`artifacts/balance-workshop-20261023/plan-stage-acceptance-frozen.md`，其hash匹配历史`review-manifest.json`内原验收文档项。旧manifest根SHA256保持`031bd400dc92710e4f9bed34ec7508de13b45775f4672a9dfff9a37a779498bd`；它绑定方案阶段快照，不能直接用旧工具验证已更新的本验收账。新manifest提供这一历史路径映射并复核其余原输入。
- 父线提供的`miniprogram/src/lib/family.ts`及`family-runtime.ts`是只读依赖快照，含真实`balancePrepared()/prepareBalance(epoch)`。本线从facade导入，未编辑或伪造helper，未把共享快照列为本线交付源码。
- 原目标文档WIP、依赖链接、其他游戏与记录全部保留。仅新增约定规则/分包/专属测试/检查脚本/专属文档与artifacts。既有构建命令生成离线publication和dist，不修改AppID配置；未安装依赖、调整sparse、访问/散列/复制/stage配置、操作UI/账号/权限/真实分享/发布/手机码、删旧记录/树/分支或派代理/新任务/自动化。

## 精确实现文件

| 路径 | 行为 |
| --- | --- |
| `packages/family/balance-workshop.ts` | 深冻结六关目录、状态校验、绝对place/pivot reducer、整数力矩、当前用料目标、孔位/实际力臂描述 |
| `miniprogram/src/subpackages/balance-workshop/play/play.ts` | 真实共享准备/预算、正式与试摆、一次性session token、手势最终坐标、多指取消、撤销/取回/重摆/逐关内存、B6两委托、布局降级、退出恢复 |
| 同目录`presentation.ts` | 委托文案、固定块说明、当前力矩/用料反馈 |
| 同目录`play.wxml` | 原生梁/孔/配重/支点图、完整点按路径、固定高度提示区域、操作/依据、全页纵滚及降级明细 |
| 同目录`play.wxss` | 18/22中文、48px按钮、flex垂直居中、四列孔位、相邻圆片间距、提示区占位、无固定游戏高度裁切 |
| 同目录`play.json` | 专属标题，无新权限 |
| `scripts/balance-workshop-design-check.mjs` | 内嵌获批catalog，独立单位重量展开oracle，真实产品全状态/动作比较与可达性 |
| `tests/family-balance-workshop.test.mjs` | 真实规则、完整轨迹、独立oracle、零力臂/用料反例、损坏库存及不可变目录 |
| `tests/family-balance-workshop-page.test.mjs` | 读取实际WXML可见/启用按钮的Page模拟、六关连续流程及恢复风险；不声称原生命中/滚动模拟 |

路由预期是`subpackages/balance-workshop/play/play`。本线未修改app/home；父线注册正常分包、入口及共享准备流后才是可从产品入口到达的候选。全项目构建此时未注册该路由，因此不能用其包体报告冒充本游戏已集成预算；独立真实facade分包报告另列。

## 六关行为与交叉证据

| 关 | 实际决定 | 状态/解数 |
| --- | --- | --- |
| B1 一样重，摆两边 | 同重不等力臂；先试右一失败再右二 | 73/8带ID解，4种几何距离 |
| B2 轻块站远一点 | 异重与距离补偿 | 15/2 |
| B3 两块一起帮忙 | 不同配重作用相加，必须两块都用 | 21/2 |
| B4 支点也能挪 | 孔位不动而距离变化；支点同孔距0 | 15/2 |
| B5 只添一块 | 在有限材料中选重量和孔；多添不合格 | 73/2 |
| B6 同台两份委托 | 同库存先添两块再三块全用；梁平但缺材料仍不合格 | 73/首委托1解，次委托2解 |

270合法且初态可达状态、2,484有效转移均由独立oracle对真实TS产品规则逐状态/动作交叉验证。oracle不导入产品的合法性/力矩计算来给真值：独立笛卡尔枚举、一孔一块、按单位重量展开，再比较重心分子与p×总重及实际两侧/用料。产品目录逐字段与获批fixture一致。非法动作、重复绝对操作、非有限/非整数/布尔/数组/对象值、固定块、占用孔和未知ID保持状态；损坏state fail closed。恢复依赖可逆真实动作，不靠渲染自证。证据见`oracle-final.stdout`与定向测试。

研究阶段95,410断言证书保留，未冒充新增产品测试数量。产品定向测试目前18项，覆盖全部主解/备解/反例/恢复以及下面的Page路径；断言/状态数不证明理解、趣味或效果。

## Page路径已模拟与尚待原生

| 路径 | 当前工程证据 | 原生缺口 |
| --- | --- | --- |
| 六关点按、B6连续两委托 | 测试从实际WXML枚举可见启用按钮操作；试摆不记录成功、确认一次、历史2/2但当前失败分开 | 每关至少一条完整原生流程，B6不能漏第二委托 |
| 取回/取消/占用/撤销/重摆/选关 | 不复制库存；撤销完整p与位置，最多20；重摆只改本关、保留曾完成；切关保正式内存 | 中文反馈、禁用原因、可发现性 |
| 最终end坐标、多指、旧token | end重新换算，不沿用最后move；无move最终横移可试摆；多指start/同时多指end取消重绘；旧ID/token不污染新局 | 原生事件顺序、滚动冲突与合成tap |
| 支点/零力臂 | p改变不动配重绝对孔；A=-1/p=-1显示在支点上距0；所有图/详情重算 | 实际文字/三角支点邻接与可理解性 |
| hide/show/unload/epoch | 同epoch仅保正式；取消预览；unload清局；新epoch已重新准备时也重置B6旧task索引 | 真正刷新、后台/恢复和旧回调 |
| 预算/休息/退出失败 | 操作面板仍active；动作前tick拦真实休息；退出先结算，失败重核预算，重复/后台/旧epoch失败不复活 | 真实共享预算整合由父线核；模拟runtime不代替真实预算操作 |
| 尺寸/降级 | 查询抛错、无效矩形时禁拖；六关按钮仍可完成；保留预览/库存；重试恢复；陈旧测量/resize/滚动失效 | 原生view实测、尺寸回调、视觉失败与恢复 |

主图采用原生view几何，无Canvas初始化依赖；Canvas API故障项不适用，已以图示尺寸失败的等价明细/按钮降级覆盖适用路径。不得把这行记作“Canvas原生通过”。目前不使用动画/声音、外部图片或字体，倾角只取±8°/0°提示方向。

## 字号、触点和小屏证据边界

标准正文18px、大字22px，质量/ID也各自明确18/22；标题22。按钮min-width/min-height48，flex双轴居中；最窄320宽可用W296，四列孔按钮各68，22px双字44+padding16+border4=64≤68。取消/确认两列各144，最长“撤销上一步”110+padding24+border4=138≤144。材料最多三列各93.3，内容可换行，72px最小高度。图示圆片宽28，最窄孔距33，±8°后相邻中心距约32.68，当前几何测试确认不重叠。

梁有八孔和固定孔序，三角支点可移动，详情另说实际距支点多少；孔名不是力臂。图示采用192px高度，容纳孔序与22px注释，属于本合同内布局细化。孔位原因区每格保留56px；支点模式用108px说明占住第二行，避免对象切换让确认区突然上跳。

320×568/375×667/430×932标准与大字仅完成尺寸和样式/几何模拟，**尚无原生布局或命中框截图**。最拥挤B6大字的原方案约1088px是预算估算；当前原因占位、详情和换行可能更长，不当作实测高度。整页无固定游戏高度、无overflow裁切，允许滚到确认/撤销/末尾，实际滚动尾部、安全区、长反馈和首30秒发现均交父线测。图示和孔上小圆点不作触点，点按替代拖动完整可用。

## 实际检查、官方编译与包体

最新精确命令/UTC起止/退出码在`implementation-command-results.json`，stdout/stderr各自保留，候选源SHA256在`implementation-inputs.json`。执行目录始终为本树。

```sh
node --experimental-strip-types --test tests/family-balance-workshop.test.mjs tests/family-balance-workshop-page.test.mjs
node --experimental-strip-types scripts/balance-workshop-design-check.mjs
/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/wcc miniprogram/src/subpackages/balance-workshop/play/play.wxml
/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/wcsc miniprogram/src/subpackages/balance-workshop/play/play.wxss
npm run check
node artifacts/balance-workshop-20261023/measure-isolated.mjs
```

定向18项、独立oracle、官方WCC/WCSC与完整check均退出0；完整check含861项测试、0失败，状态以最终结构化命令记录为准，不能将模板mock替代官方编译。WXML不含mustache实体运算符，无else/for同节点。官方编译只传本游戏WXML/WXSS，未读项目配置。编译stdout仅是工程产物，不是原生界面截图。

独立包使用真实`mini-bundle.mjs`先产出真实main facade，再按正常分包bridge构建本游戏；闭包没有`miniprogram/src/lib/**`重复输入，只有一条允许的main facade引用。`isolated/package-report.json`当前专属包31,660字节，限98,304，余66,644，包含JS/WXML/WXSS/JSON。真实共享facade自身不是本款主包增量；≤4KiB主包增量及多游戏累计预算要由父线注册集成后计算。此隔离包不是独立分包配置，也不是正式上传包。

## 失败历史与修复

`failure-history.json`保留真实失败、命令状态及修复说明；失败日志未删除。

1. 首轮tsc退出2：本线WindowInfo联合类型漏screenTop；另有未生成共享publication引出的依赖错误。修正类型并调用既有generate，之后完整check通过。
2. 首轮定向16项中14过/2失败：一个真实问题是尺寸查询失败取消按钮预览，确认不可用；修为只禁拖，六关降级可完整完成。另一个是测试误把已横拖且仍在容忍带内的松手当纵向优先，修正测试场景区分纵向先发生和真正出带。
3. 只读参考路径找错，以及安装目录lookup中的rg诊断（管道最终exit0）均如实记录，未伪造“所有命令首次都过”。
4. 自查补修新epoch的B6任务索引、双指同时end、畸形库存键、准备/休息页退出失败反馈、孔位原因占位；每项相关测试与最终官方编译/完整check重跑。不将这些称为已观察到的原生缺陷。

## 交接与持续目标

本会话已有正式active goal：完成获批六关、UI/玩法/恢复、精确冻结证据，并按父线实际原生和独立Astra反馈继续修复。首版和测试数量不是完成标准。交接使用`implementation-review-manifest.json`精确清单，不用未提交HEAD冒充代码版本；父线拥有Git，后续首次独立代码审查必须绑定父线实际base/head净差异。

下一步由父线注册共享入口、同步原生候选、至少逐关一流程、风险适配/预算/恢复、累计包体与旧游戏回归，再新独立Astra首次代码审查。六维20/20/20/15/15/10和96目标保持；没有自评分。具名内容/权利/适龄、儿童理解/趣味/主动复玩、家庭观察全部仍缺，工程不能代签。候选冻结后本线不暗改，收到父线明确反馈后只解冻受影响文件并重算证据。
