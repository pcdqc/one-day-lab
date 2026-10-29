> 2026-10-29 后续：用户继续要求游戏内界面优化，已新增六款场景与即时操作重排。当前内容及原生覆盖以 [游戏内重排记录](gamehouse-inplay-impeccable-20261029.md) 为准；下文是前一轮目录/控件减噪的历史结论。

# Impeccable 视觉减噪

2026-10-29，Asia/Singapore。用户认为当前UI的AI味过浓，要求安装 `pbakaus/impeccable` 并按其方法调整。接续六款游戏版本，旧目标与未完成的素材、原生、真人证据继续保留。

## 已确认方向

- Impeccable 4.8.0安装至本机skills，固定源提交 `5e745ace7e151feb2a93d360d0281fe39448b857`。63文件与审阅源哈希一致。使用distill、quieter、operate；未安装hook或运行下载引擎。
- 首页从同构彩色厚卡改为清楚的目录，合并重复年龄、六关与草稿说明，保留全部入口和字号、成人门及读取失败重试。
- 六款只精简页面控件装饰；保留玩法、实体、场景美术、测量和触点几何。实物承担游戏个性，控件负责操作。
- 实施树 `one-day-lab-cms-review-queue`，基线 `ac64ac0744b742326d1f9db79c4f5077e36d764b`。主树配置与其他工作树WIP保护不变。没有远程发布、上传或二维码。

## 审查与验收

新方案会话：`01a186d2-dbab-7323-9389-a082d678fd54`（Astra Impeccable 家庭游戏屋视觉减噪方案审查）。设计合同、独立尺寸稿与审查报告位于 `artifacts/impeccable-20261029/`。静态稿不能当原生通过。

本轮产品提交 `9a69f77ad9aafda3e127336fdb887ecfd114ffb3`，基于上述基线，共8个产品文件加本文初稿。没有新增依赖或游戏逻辑/实体/测量改动。首页12个原有入口/操作绑定与条件逐项对照一致；六款WXSS净差异只含批准的颜色、圆角、阴影和选中标记，不动布局几何。

- 设计审查：`APPROVE_SCOPED`，零阻断，见 `design-review.md/json`。
- 新独立代码会话：`01a186df-f13c-7ef1-afff-770ddf19df7f`（Astra Impeccable 家庭游戏屋代码审查），对精确base/head净差异给 `PASS_SCOPED`、无新P1/P2，见 `code-review.md/json`。本轮两角色都另开精简会话，旧长会话保留，符合AGENTS轮换规则。
- `npm run check` exit0：1360/1360；WCC新编1/复用16、WCSC新编7/复用11，全部exit0。输入 `afc458be098d5a7262a315d7813267bd77dbd06a7b89a100366cdc46f89b6f5c`。主包1,444,708B、总包3,292,417B，预算内。见 `verification.json`、`check.log`、`build.json`。
- 16项source/dist白名单受控同步至本机 `one-day-lab-family`；备份保留，201 source/137 dist最终全量匹配清单，见 `sync.json`、`main-match.json`。两份project配置未读/hash/复制/写入/暂存。
- 同一新代码角色对新增原生证据短评 `PASS_SCOPED`：实际看12张图，无本轮新增P1/P2，见 `native-review.md/json`。保留320 SDK事件与430恢复限制，不把旧验收缺口改成通过。
- 原生开发者工具：414大字前后、240标准/大字及全页实际滚动、320标准/大字及底部、375标准、430双字号及底部；六款375标准场景和代表性选中/禁用/主要操作已看。细节和截图索引见 `native.md`、`native-index.json`；不是物理真机验收，也不是完整六关验收。

## 保留问题与接续

本轮是首页与控件视觉减噪。收纳、平衡新美术仍未完成，旧六款全关卡、素材失败、后台、休息及真人/儿童证据缺口不自动关闭。印书仅观察上墨/覆纸/揭纸，未点交付，不称通关；分水试倒取消，正式水量不变。

设备切换曾出现SDK `appLaunch with non-empty page stack` 和首次字号点击无变化，普通编译刷新后恢复响应；启动/模板刷新也有工具错误。事件完整保留在 `native-events.json`，不称全程零错误或根因已修复。AX部分陈旧，以实际查看的原生图为准。未清缓存/控制台/存储，未改时钟或真实休息预算。

前后对照 `artifacts/impeccable-20261029/home-before-after.png` 为同414大字原生全图的矩形裁切和等比缩小，左旧右新；不是设计模拟。源图和hash保留。
