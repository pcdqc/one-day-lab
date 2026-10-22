# 本机记录读取失败与恢复合同

2026-10-23，PB-CODE-02 最小共享修复。独立 Astra 方案通过依据：`artifacts/packing-box-20261023/shared-read-failure-plan/review.md`。全部消费方已集成，完整check第020次1165/1165及官方WCC17/WCSC18通过；代码复评和新原生验收尚未关闭。

## 可信读取与显示

`family.ts` 是唯一运行时，`family-runtime.ts` 只转导出。实现中 `readStateChecked()` 对应方案里的 `readStateResult()`，每次执行真实同步读取，返回 ok/epoch/source/state 或 ok=false/epoch/reason。成功返回脱离内部缓存的副本。undefined、null、空字符串为兼容缺失值；false、0、数组、字符串等顶层无效值不能初始化覆盖。已见已存记录后同 epoch 缺失返回 conflict。

`readState()` 只供初始展示：未知时返回本 epoch last-good 或占位值，不能证明授权、准备、休息、保存成功。未知不能被解释为“尚未准备”“已关闭试验”或有效零统计。

`readFamilySnapshot(active)` 以同一次 checked 读取的状态和预算结算，返回 state、budget、persisted；写失败可保留可信本进程预算但 persisted=false。`childBudget` 仅作兼容结算，未知返回 null。每个正式操作使用完整可信判定；纯拖动坐标与Canvas测量只做 checked 校验，不因移动/测量反复写预算。需要先检查已撤销持久许可的旧页可纯 checked 预读，再单独完整 snapshot 复核；第二次失败必须停止，不拼接两次许可。

## 原子派生与授权

`patchState` 接受常量 StatePatch 或同步纯 updater(latest)，StatePatch 不允许 budget。先成功读取再执行 updater，epoch复核后一次保存；失败不排队、不自动重放。收藏、故事集合与大字开关从 updater 的最新值派生。`writeState` 为私有。已获贴纸的幂等领取成功，不新增存储写入。

授权未知停止受保护动作。`needAdult(checked?)` 可接收同一同步动作中刚取得的可信读取，避免第二读与第一读拼接；无参数仍自行读取。成人页未知保留正式练习并使旧交互失效，已知授权撤销仍执行原门禁。app.hide 使用 revokeAdult，先在内存即时撤销，再尝试持久化；重新授权仅成功保存后生效。

故事写失败保留当前页面草稿，显示未保存并提供显式重试。偏好保存失败不显示新值；年龄切换保存失败保持原练习和原年龄。预算/其他偏好成功写入不代存失败作品。我的页在未知时不展示有效统计；缺失或关闭的试玩窗口不因查看页面建立记录，启停使用同一事务派生。

## 计时及恢复

冷启动未知不得建立默认预算。可信活动第一次检测读取失败，结算至检测时刻一次并置 active=null；未知间隔不补算。恢复只将可信预算覆盖层合入最新读取的状态，保留最新限额、偏好与作品。底层预算和覆盖层持久化基底冲突时停止覆盖并提示重试，不用 max 等猜测合并。

时间线验收：1秒开始，4秒首次故障，14秒恢复并重新开始，16秒停止，仅累计5秒。重复settle/hide不重复累计；真正休息保持原截止，到期自然复位。clear失败不清缓存；成功清除才递增epoch并清全部预算、显示、trialFault和授权缓存。

## 消费方与证据

13个游戏Page（含纸狐狸play/hide）、首页、我的、成人、evidence门禁及app生命周期同批适配。未知期间取消预览/手势/动画等瞬态，保留正式关卡/布局；可见重试，恢复重新读取。cold pending仍能退出；pending不释放别的导航请求所有权。

测试只使用真实bundle与合成Map，禁止在设备注入存储故障或改真实休息。纯规则、Page模拟、真实runtime/Map、官方编译、真实原生点击、真人/儿童证据分别记录。故障提示的原生表现和所有受影响新候选路径仍待本机验收，不以测试数量或方案PASS代替完成。
