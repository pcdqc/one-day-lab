# 《小小平衡台》r2修复候选与验收账

2026-10-23；`balance-contract-v1`。**独立方案PASS；首次独立代码审查REQUEST CHANGES（0P1/2P2）；两项及UI建议已有本线修复候选，独立复评与r2原生验收仍缺。** 目标仍为六维内部96/100，不预填分数、不签真人通过。r2交父线后按新manifest冻结，只凭明确反馈解冻相关文件。

## 版本与冻结对象

工作树`/Users/johnsig/github/one-day-lab-balance-workshop`，分支`codex/balance-workshop-six-levels-20261023`。本线HEAD仍为建树基线`aeedd1f66b0f9455abe0f60d3eb1d1d1e29f2a41`，未commit/push/PR。父线已将r1集成至`cb4ad60f9d748fcf73b5d9140ac400a5c9d3aed7`；r2补丁相对此**实际被审查提交**生成，父线集成后应给原Astra新head复评。

- [获批方案](balance-workshop-plan-20261023.md) SHA256保持`1c9402a35d1c9655b9f39ac8ccbb6e66793328a5bff19eb6c01f5013a345f9b9`，六关/数学/库存/动作模型不变。
- r1 manifest根SHA256保持`b21e9c8ff03681f665100ee03ac398f77820aa069c6763e0242f6e37d9fa1d11`。r1验收原文保存在`artifacts/balance-workshop-20261023/p2-review-fix-01/acceptance-before.md`，旧日志与包体未覆盖。r2工具以cb4中的原产品字节及该验收快照核对原49项证据。
- r2清单：`artifacts/balance-workshop-20261023/p2-review-fix-01/review-manifest-r2.json`；补丁`candidate.patch`；逐项报告`fix-report.md`；原审查和UI授权范围`review-receipt.json`；实际命令`command-results.json`。
- r2只有四个产品/测试文件改动：`miniprogram/src/subpackages/balance-workshop/play/play.ts`、同目录`play.wxml`/`play.wxss`、`tests/family-balance-workshop-page.test.mjs`。其他五个专属规则/测试/配置/展示文件与cb4相同；专属验收账及证据更新属于本线范围。
- 共享`family.ts`/`family-runtime.ts`保持父线提供的只读依赖快照，未编辑/提交。未改app/home或其他游戏，未操作本机UI/账号权限、真实存储/休息、分享发布/二维码、AppID配置或sparse，未派代理/任务/自动化。既有WIP、旧游戏、记录、树/分支/历史保留。

## 复现、修复及关闭边界

| 发现 | 本线证据与候选行为 | 仍需独立关闭 |
| --- | --- | --- |
| B1 当前退出fail遇新epoch卡住 | 修前4条代码回归1过3失败，包含exit-pending且无出口。回调只接受当前可见、仍pending、request相同的请求；复用onShow清旧epoch局、重读准备/预算、只建一个时钟。新epoch未准备回prepare，已重新准备新建B1，真实休息mock仍有效则rest；均有失败提示和再退出入口。重复/隐藏/旧请求不能影响新请求 | 原Astra对新head复评；原生退出失败/epoch/预算时序 |
| B2 仅B6完成却称六关都试过 | 跳关完成两委托时levels.ever仍仅[6]；按钮改“选关再试”，状态只说“本关两份委托都曾完成”。没有把当前关allDone当全局计数 | 原Astra复评，原生跳关文案 |
| UI P2 确认位置看不到结果 | 修前两条UI回归均失败。确认行旁新增localFeedback：试摆说尚未放下；确认说对象/目的地、实际平衡/失衡和当前委托结果；取消/撤销/取回/拒绝同步重算。占用说具体孔/物件，不用泛化“或”隐藏原因。上方完整正式装置反馈保留；动作和试摆消息移到确认位置，不新增强制滚顶部 | r2原生B1正确/错误试摆、取消、确认失衡、撤销；标准/大字；实际拖动布局 |
| UI P2 孔位空占 | 每排短状态由56改标准24/大字28；两排由224变160/168，减少64/56px，行距8、按钮≥48。保留已有A/不可用，完整原因放aria-label及共用说明；B4对应占位76/80。另复现选中3px边框导致大字高度50，改2px物理边框+1px内描边，28+16+4=48 | 原生各状态行高、字形/命中框与B4实测 |
| 形状用词 | “梁下看孔位，配重上看份重”；不重画装置或改数理 | 原生可读性 |

原测试曾把new epoch后leaving=true/clock=0当成功，已改成检查可见恢复和真实可重试按钮。修前失败日志均保留：`reproduction-before.log`（4项、1过3失败、exit1）、`ui-reproduction-before.log`（2项全失败、exit1）、`selected-border-before.log`（1项失败、exit1）。这些是复现/静态证据，不是原生失败录像，也不等于Astra已经关闭发现。

提示“已操作”标记只在Page内存：切关保留，重摆本关重置，epoch失效/unload清除；没有新存储或权限。试摆仍不改正式状态和曾完成，最终松手重算、多指取消与令牌隔离保留。

## 最终工程证据

命令均以本树为cwd；输入SHA256、argv、UTC时刻、退出码、stdout/stderr在r2 `command-results.json`。最终五条均exit0：

```sh
node --experimental-strip-types --test tests/family-balance-workshop.test.mjs tests/family-balance-workshop-page.test.mjs
/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/wcc miniprogram/src/subpackages/balance-workshop/play/play.wxml
/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/wcsc miniprogram/src/subpackages/balance-workshop/play/play.wxss
npm run check
node artifacts/balance-workshop-20261023/p2-review-fix-01/measure-isolated.mjs
```

本线定向 **25/25**，完整check **868/868**，类型/内容/构建及官方WCC/WCSC通过。规则源未变，完整check继续包含独立单位质量oracle对真实规则的270合法可达状态、2,484有效转移和全部轨迹/反例/恢复。计数不当体验评分。

r2隔离正常分包 **33,009/98,304字节**，余65,295；真实main facade先实际构建，分包无重复main runtime输入。`isolated/package-report.json`绑定JS/WXML/WXSS/JSON实际字节。本线app/home尚无注册，因此本线完整build包体报告不是父线集成预算；父线r1报告的946/946、WCC16/WCSC17、主包1,423,080/总1,756,458属于cb4工程证据，r2累计包体/新head仍由父线验证。

最窄320的四列孔按钮68px，三字短状态最多66px（22字预算），选中边框不改变盒尺寸；行高和B4两排等高由样式/几何模拟核对。全页仍可纵滚，无固定游戏高度/裁切。图示为原生view，不依赖Canvas；尺寸失败的等价按钮/明细和恢复保留。以上不代替原生文字包围盒、滚动末端、安全区或真实触点测量。

r2复核：

```sh
python3 artifacts/balance-workshop-20261023/p2-review-fix-01/r2-manifest-tools.py verify
```

不要直接用r1 verifier检查已经解冻的当前源码；r1原文与证据保留，r2 verifier按历史路径映射核旧49项，再核当前r2输入与包体。后续明确反馈引起变化时须新清单和受影响复测。

## 原生、审查、评分与真人缺口

父线已提供cb4的375标准B1初态/确认图与试摆→放下合格观察；本线实际查看确认图，支持“旧候选结果在上方屏外、孔位空白较大”的UI反馈。它不能证明r2局部反馈/行高通过，不能扩成六关或其他视口结论。

父线下一步：集成四文件补丁、给新head让原独立Astra复评B1/B2，并原生复验B1正确/错误试摆、取消、正式失衡、撤销；标准/大字；B4支点/零力臂/相邻物件和压缩行高。六关至少逐关一条完整原生流程、B6两份、320/375/430标准大字、最终松手/多指/系统cancel、hide/show/refresh/预算/真实休息/退出失败/降级恢复、累计包体与旧游戏回归仍按各自实际证据交账。

目标固定六维20/20/20/15/15/10及96/100；目前不授总分。首次独立代码关口仍是REQUEST CHANGES直到原Astra复评，未自签关闭；具名内容/权利/适龄、儿童理解/趣味/主动复玩、家庭观察均未签。持续目标尚未完成，本线冻结r2供收集，按明确后续反馈继续修复。
