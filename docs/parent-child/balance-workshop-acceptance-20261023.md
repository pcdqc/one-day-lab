# 《小小平衡台》r3可信快照适配与交接

2026-10-23；六关`balance-contract-v1`不变。**本款r3定向与真实bundle/Map验证就绪；共享P1、最终集成全仓check、独立代码复评、原生及96/真人目标仍未完成。** 父线已转交r2的B1/B2独立关闭，本次是新批准的共享读取故障合同适配，不能沿用旧关闭结论自签r3。

## 交付与边界

树`/Users/johnsig/github/one-day-lab-balance-workshop`，本线HEAD仍为建树基线`aeedd1f66b0f9455abe0f60d3eb1d1d1e29f2a41`；父线r2集成/本次比较基线是`60db4c872d8590adbd56e5ea381c3734fefe8a27`。无本线commit/push/PR。r3只改三个产品/测试文件：

- `miniprogram/src/subpackages/balance-workshop/play/play.ts`
- 同目录`play.wxml`
- `tests/family-balance-workshop-page.test.mjs`

数理规则、孔位/库存/六关、展示计算、r2样式与其余五份专属源码/测试保持基线字节。共享family/runtime由父线刷新，本线只读，不回传覆盖；不改app/home、其他游戏或共享canonical，不安装依赖、不操作设备UI/账号权限、真实记录/休息、配置/AppID、sparse、发布/分享/二维码，不派代理/新任务/自动化。原WIP、旧游戏、记录、分支/树/历史保留。

r3目录`artifacts/balance-workshop-20261023/shared-read-r3/`：`review-manifest-r3.json`精确冻结；`candidate.patch`相对60db提交；`fix-report.md`详细状态/证据；`command-results.json`实际命令与输入/依赖前后hash。原r2清单根SHA256 `94b8c69db9da313c83def3f692f8cd4bd07a2d21495cf7cb316ca53794aac30c`保持；原验收快照保存在本目录`acceptance-r2.md`，旧37项证据未覆盖。

## 当前生效的故障合同

原[六关方案](balance-workshop-plan-20261023.md)的数学和交互证据复用，原方案SHA256仍`1c9402a35d1c9655b9f39ac8ccbb6e66793328a5bff19eb6c01f5013a345f9b9`。本次父线提供的共享read-failure方案PASS补充了原方案“读取可得”的假设；批准文档路径/hash见`review-receipt.json`，全局方案实现不由本线自签。

Page用一次成功`readFamilySnapshot(active)`的整份state/budget获取字号、预算与许可依据；未知结果不含可用state，不使用readState展示fallback判权。prepare/rest转活动若需第二个完整active snapshot，第二次失败仍未知，不拼接首次prefs与后续预算。childBudget只保留hide/exit纯结算，null不解引用。

read/invalid/conflict显示可恢复`unavailable`，取消试摆、手势、待确认意图和旧尺寸回调；正式六关布局、各关撤销、曾完成和当前委托保留。未知不撤销prepared、不伪造休息到期或默认预算；实际可靠clearEpoch改变仍真正清旧局。冷启动读取失败也有可靠内存epoch和退出/重试。恢复按最新可信字号、准备、真实rest/limit决定视图，不补算未知间隔；自动恢复和休息结束会重测拖把手。

persisted=false是“可信读取、预算未保存”，可按共享预算继续但明确未保存。退出当前request即使持续未知也释放自己的leaving、同时显示读取失败和导航失败；旧fail不能解新请求。输入/异步身份先过期检查，再读取当前snapshot，不能由陈旧尺寸回调污染新会话。

## 当前验证

最终依赖前后稳定且本款输入未变，精确SHA256见manifest；这绑定当前父线提供的依赖快照，不声称其为最终共享核心。

| 检查 | 实际结果 |
| --- | --- |
| 本款定向 | 37/37，exit0 |
| 其中实际正常bundle＋合成Map | 5组，真实main owner/facade同一函数/缓存、真实Page相对require；不是预算mock替代 |
| owned严格类型及实际依赖 | exit0 |
| 官方WCC/WCSC | 各exit0，只编本游戏文件 |
| 实际隔离正常分包 | 35,348/98,304字节，余62,956；无重复main runtime输入 |
| 本树`npm run check` | exit2，在其他17处尚未迁移Budget\|null的类型错误停止；没有本款错误；该命令未继续全仓测试/构建 |

其他错误在family-cafe/home/kids/snack-shop/team、paper-fox、road-delivery、shadow-play、theatre，均属父线或其他线。没有非空断言绕过或越界修复。父线已说明集成树完成其余消费方，等待本清单后统一全仓check；本树错误不冒称父线当前版本失败，也不隐去本树未通过。完整日志在`full-check.stdout`。

实际bundle/Map覆盖冷读失败且write可用、读写双故障、read恢复但write仍失败、全部恢复；零默认写入；保留新偏好/故事；t=1s→4s失败→14s恢复→16s停止累计5秒，不补未知10秒；第二完整读取失败不开始；真实休息不清掉/延长；真正clear使旧准备/局失效；invalid/异常缺失/conflict不猜测覆盖；当前退出失败恢复与旧owner隔离。Map/时钟/导航全为合成，不操作设备记录。

mock补充覆盖全部六关保存状态和历史的read/invalid/conflict暂停恢复、字体更新、persisted=false、旧测量、恢复尺寸与准备/导航边界。规则源未变，原270状态/2,484有效转移证书复用，相关真实规则测试本次仍执行。

修前证据及装配失败均保留：`reproduction-before.log`、`rail-recovery-before.log`、`targeted-first.log`（提示条件断言写错）、`targeted-real-first.log`（clearFamily不在facade，改用真实main owner与共享chunk）。未添加假共享导出或以mock代实际bundle。

复核当前冻结：

```sh
python3 artifacts/balance-workshop-20261023/shared-read-r3/manifest-tools.py verify
```

## 下一步与长期缺口

已用get_goal确认原六关/96持续目标存在，沿用原目标，没有重复创建。一次冻结不是全部完成。

本线可独立执行：明确且语义不变的局部问题自查/修复、补受影响Page或真实Map用例、保持snapshot依赖hash与证据匹配；不重复运行无变化检查。当前可执行r3故障边界已覆盖，冻结后按明确新反馈解冻。下一轮重点是可见pending/重试、异步尺寸与当前/历史/双委托恢复的实际反馈；新增玩法或策略须先Astra方案。

父线专属：最终共享核心与其他消费者集成、唯一全仓check/累计预算、提交新head并独立复评共享P1与本款、原生六关及B6两委托、320/375/430标准大字、拖动/多指/cancel/最终松手、后台/刷新/真实预算休息/退出失败/故障恢复。旧375标准B1图片仅属旧候选，不能证明r3故障UI。

固定六维20/20/20/15/15/10及96目标保持，尚无r3独立总分。具名内容/权利/适龄、儿童理解/趣味/主动复玩和家庭观察缺口保留，不能用工程数量代签。
