当前执行状态见 [质量r7与原生验收](gamehouse-quality-r7-20261023.md)：六款各六关已实现；内部阶段拼路/影子/印书/出发箱96，平衡/分水95。最新产品59d7ec1，check029通过1300/1300、CI39912178210成功，印书padding独立代码限定PASS。微信无追踪C14；印书320大字双页/标准查看返回完成且独立复评96。分水干净版P试倒/取消及一次实际A>S拖动成功，随后自然休息，原异常根因与其余验收继续。PR152仍draft，未最终合入；以下保留历史。

### C11：BW-1-P3 已独立复评关闭，原生继续

1986aa66050c645379d0db7c93b5cab628a752f3的独立Astra r2限定PASS，原失败用例逐字节复用后转绿，定向4/4。正式/试摆数值的原270布局、3048投影证据保持有效；完整check026为1286/1286，CI39899535488成功。C11已经普通编译并进入320大字B1，随后自然休息，未改记录/时间；尚不能称最新六关原生通过。报告见 `artifacts/gamehouse-quality-r6-integration/astra-water-balance-r2/review.md`。BW3加G方案经独立审查DEFER实施，研究保留；96和真人家庭观察未完成。下文为阶段历史。

### BW-1-P3 修复复评过程

独立Astra指出支点确认提示写“放下”、实际按钮“挪好支点”，数值/提交正确但批准文案合同不完整。父线按选择统一提示，包括未开始、拖动未松手及可确认阶段；配重保持“放下”。实际WXML按钮文本对照与支点拖动回归通过，三项BW-1定向通过。最终完整check026通过1286/1286，input19b68ef1ea7a9c53a7ed28b015eda77aa48299f9c8c9763c28c814ca415ada38，主包1444754、总包1863767；全部模板样式未变，复用025/024有效证据。新提交仍待原水/平衡Astra复评，其他四款已限定PASS且源码无变化。原生候选尚未更新，96及真人观察未完成。

# 《小小平衡台》r4调用边界修复与验收账

2026-10-23；六关`balance-contract-v1`与固定六维96目标不变。**r4本线验证就绪；新集成head的独立复评、全仓检查、原生与真人目标仍未完成。** 父线r3集成提交为`666dfc45f1404bdda1fa8e0b7730c6f843f4585b`，父线报告该基线完整check1165/1165。此证据不能冒充r4通过。

## 冻结交付

工作树`/Users/johnsig/github/one-day-lab-balance-workshop`，本线HEAD仍为`aeedd1f66b0f9455abe0f60d3eb1d1d1e29f2a41`。r4补丁相对父线实际被探针检查的666dfc提交，只改：

- `miniprogram/src/subpackages/balance-workshop/play/play.ts`
- 同目录`play.wxml`
- `tests/family-balance-workshop-page.test.mjs`

规则/六关/库存/孔位、展示计算和r2样式不变。父线允许同步的family.ts/runtime已先比较、按明确路径复制为只读依赖，不交付为专属变更；前后hash在`call-boundary-r4/dependency-sync.json`和最终命令记录。本线未改父树/shared源码、Git、其他游戏、配置/AppID、UI/账号权限、实际记录/休息、分享发布或二维码，没有创建任务/代理/自动化，原WIP/旧游戏/分支树历史保留。

目录`artifacts/balance-workshop-20261023/call-boundary-r4/`包含新`review-manifest-r4.json`、`candidate.patch`、`fix-report.md`、`probe.mjs`/`probe-results.json`、真实命令和失败日志。原r3 manifest根SHA256仍`3c30fa0b10798fc1b3907f221395a7ba12c0ff103d5eee6b4f83db7d943df531`，旧验收保存在本目录`acceptance-r3.md`，历史产物不覆盖。

## 生效边界

原Astra r3探针证明旧epoch退出fail会重建记录/暂停新预算，且每touchmove/measure走完整snapshot写预算。修前独立回归4项1过3失败，保留`reproduction-before.log`。新公共边界收紧取代r2/r3的跨epoch自动onShow恢复：

1. 所有旧epoch/token/session/布局generation/隐藏事件先于checked read或snapshot拒绝。当前退出request同时核可见、request、session、布局generation；跨epoch旧fail只本地解锁、清旧局、停旧时钟、显示“设置已变化”，不读、不写、不自动onShow。
2. 本地暂停仍有退出与显式“重新确认”。只有真实onShow或当前可见的明确重试可采用新epoch；隐藏重试不复活页面。故障状态与真实_visible分开，storage failure不伪装真实hide。
3. 纯touchmove、测量、滚动和取消使用readStateChecked，同epoch/prepared/静态restUntil检查；失败仍暂停、取消瞬态、保留正式局。旧触摸ID即使带当前dataset也在读取前拒绝，不能由checked失败暂停新手势/预算。
4. 正式start/end、当前按钮动作及正常timer继续完整snapshot结算。timer以独立生命周期generation/request/epoch隔离，不能绑定每操作都会变的输入token导致漏计。旧timer不能加入新预算。

既有读取未知不默认写回、不假定未准备或休息结束、persisted=false明确未保存、六关/历史保留、真实clear失效、最终松手重新计算与显式放下等合同保持。同epoch当前退出fail仍正常恢复。跨epoch旧回调不再有隐式读取新记录的权限，但本页不会卡死无出口。

## 成功与失败证据

最终`command-results.json`绑定三个输入文件和两个实际依赖hash，前后稳定。定向 **42/42**（其中10个真实正常bundle/合成Map测试函数）、独立probe、owned严格类型、官方WCC与实际隔离包构建均exit0。样式同字节，WCSC复用r3有效产物与hash；未以mock替代官方编译。

| 固定跨毫秒探针 | 实际结果 |
| --- | --- |
| clear后旧退出fail | 0读/0写，记录仍不存在；本页可退出/重试 |
| 新epoch active后旧fail＋旧timer＋旧hide | 0读/0写，budget前后used=0/active=1000完全相同 |
| 隐藏页显式retry | 0读/0写，visible仍false |
| 60move（每次17ms） | 60次checked读、0写，正式状态不变 |
| 10measure（每次19ms） | 20次checked读、0写 |
| 20paint（每次23ms） | 0读/0写，正式状态不变 |
| 当前timer回调／有效end | 分别结算1670／1807ms，等于合成时间；没有零写导致漏计 |
| 旧触摸ID带当前dataset | 0读/0写，不取消新手势；当前ID才检测故障暂停 |
| 当前帧读取失败后10秒恢复 | 正式B仍在盘，只累计故障前17ms，不补未知间隔 |

平衡台无JS RAF/Canvas调度，probe记录scheduledRaf=0；20paint是补充纯绘制验证，不伪称执行20RAF。所有存储/时钟/导航是合成Map/VM，未操作设备数据。

`touch-identity-before.log`保留旧触摸ID读取在前的新增反例。`targeted-first.log`中的6条旧断言要求旧epoch自动重建，已按新的公共边界改为先断言零读取的暂停与出口，再用显式重试重建；没有改时钟掩盖原计数反例。旧token与旧onHide原本零写的行为保持。

隔离正常分包 **37,853/98,304字节**，余60,451，无重复main runtime。原数学证书复用，规则测试仍执行。没有重复跑本树已知未同步全部消费者的全仓check；父线在新集成head统一检查、累计预算和原Astra复评，当前不宣称这些已通过。

复核冻结：

```sh
python3 artifacts/balance-workshop-20261023/call-boundary-r4/manifest-tools.py verify
```

## 下一步与目标缺口

沿用原六关/固定六维20/20/20/15/15/10及96持续目标，没有重复创建或标完成。本线下一步仅按明确反馈解冻受影响文件，继续语义不变的局部修复和真实bundle边界回归；复用未变化证据，不为维持运行重复测试。新增玩法/策略仍先Astra方案。

父线专属：整合新head、唯一全仓check/累计包体、原独立Astra复评调用边界及共享P1、原生六关/B6双委托与320/375/430标准大字、真实拖动/多指/取消/松手/后台/刷新/退出/故障和实际预算时序。当前原生、内部96总分、具名内容/权利/适龄、儿童理解/趣味/主动复玩和家庭观察均不由本线工程或自评替代。

## quality-r6 BW-1 交付补充（2026-10-23）

独立Astra方案BW-1 APPROVE正文、base逐文件指纹、净差异、冻结副本、实际测试回执保存在 `artifacts/balance-workshop-quality-r6/`。实施仅把正式数值显式标为“现在”，在原近确认反馈增加完整试摆左右作用与“尚未放下”，保留目的地、方向、用量与松手／确认语义。规则、六关、原解、物理、几何、WXML/WXSS和共享消费时序均未修改。

精确反例与逆向回归：B3 A右1/2/3显示右作用2/4/6且正式仍8/0；B4p=-1显示试摆2/2、正式3/1，p=+1显示4/0及F距0；预览合格不记完成，取消和确认切换两态；取回试摆与提交、占孔拒绝、后台取消、拖动未松手／松手可确认；B6试摆16/16但三件委托用量不足仍不称合格。复用既有六关主解／双委托、失效事件、恢复、库存及独立规则oracle测试。320大字长反馈仅验证自然换行／无高度上限与模板控制存在，**不等于原生字体、可滚达或触摸验收**。

首次新增测试两处夹具断言失败已保留：拖动后350ms防误触窗内立即选B导致实际仍选A；以及把既有反馈在确认之后的位置误写成之前。修正测试时间线及模板次序后再跑；未改产品防误触或布局来迎合测试。最终通过数、退出码见 `test-receipt.json` 与 `targeted-tests.log`；通过后不再刷全仓数量。未执行新全仓check／原生／账号或项目配置操作。

此为BW-1本地实施与合成验证交件，不是新的完整验收候选。父线仍需针对冻结净差异独立代码复评、集成与受影响原生320大字长反馈等路径；BW-2/BW-4保持暂缓，BW-3未实施。固定六维20/20/20/15/15/10与96目标保留，score=null，真人理解／趣味／主动复玩等缺口仍未补齐。
