# 双客人小厨房实施合同

现行逐客送餐交互以[kitchen-serving-design.md](kitchen-serving-design.md)为准；下文保留原批次设计，生成器/邀请/图示帮助的未替代部分继续保持。

2026-10-19，基线main795168790a2cc70b3221ae34763333577e862961（v58动作音乐PR #95已交付）。用户授权我们安排，重点“有趣、好玩”；先动作音乐、再双客人厨房。Astra只读规划由/root/kitchen_play_design完成，主线据当前引擎、Page及回归固定本合同；须对精确提交独立方案评审后实施，规划者不充当独立评审者。

## 玩法与界面

固定左兔右熊，两种食物apple/strawberry；头像、图示订单与该客人盘子永久对应。数字/颜色只辅助，食物图示直接承载要求。主动选盘再放食物；点任一盘内具体食物取回该盘一份该食物，不自动改选盘。一次送出两盘，分盘指出缺少/多余；错单保留作品、不扣分、不倒计时。每盘容量4，订单最多3份，允许放错后修改；不能只比较总数。

每轮5题，成功锁定后主动下一题。菜单初试/混搭/换一种以简短文字说明；食物、选盘和送出是主要触点，明确选中边框/图标，按钮显式居中、可换行和自动高度。两张客人卡在窄屏保持对应，食品可换行，不把文字塞进固定高度；取回按钮不能嵌套在选盘按钮内。随时可提示、看独立示范、换游戏或休息。

角色采用原创代码绘制的兔/熊耳朵、脸和表情，保持固定左右对应，不引入外部图片、真人肖像或新音频。只有主动核对后出现每位客人的有限回应：匹配时微笑/收到标记，未匹配时温和指向自己的图示订单并保留缺少/多余提示，成功送出可做短暂挥手。不展示愤怒、失败惩罚或强制倒计时；角色动作不驱动题目/成绩，减少动态偏好时停动画。图示/文字同时表达结果，不只靠颜色或表情。真实显示与孩子喜好仍须实际验收。

第三档未成功时自愿点一次“客人换一种”，可视展示该客人原食物→新食物；不点也能送对。改单使用预定替代订单，保留两盘、选盘，不自动完成、不增第六题。仅初始有序订单在本轮不重复；客人位置不换，订单对应交替变化。改单后的组合允许与别题相同，不增加复杂去重。游戏是原创屏幕任务，不是营养或学习效果指导。

## 有限订单与确定性

配方用向量[apple,strawberry]，按两个分量数字字典序枚举。

| 档位 | 配方及配对约束 | 有序池 |
| --- | --- | ---: |
| 1 初试 | [0,1]、[0,2]、[1,0]、[2,0]；两客人各一种且食物不同 | 8 |
| 2 混搭 | [0,2]、[0,3]、[1,1]、[1,2]、[2,0]、[2,1]、[3,0]；两配方不同，至少一盘混搭 | 30 |
| 3 换一种 | 第二档池中至少有一个合法改单候选 | 26 |

改单候选按rabbit、bear以及被替换食物apple、strawberry的固定顺序枚举。指定食物至少1份，减1、另一食物加1；替后总量不变、两客人配方不同且至少一盘混搭。第三档排除[1,1]与[2,0]或[0,2]互配的四个无合法候选有序组合。

生成语义固定，后续改变映射须升级规则标记，不能仍称k2：

1. 新模块内部采用现rng相同32位LCG：初值seed>>>0或1，每次x=(Math.imul(1664525,x)+1013904223)>>>0，返回x/4294967296；不反向导入src/index.ts形成循环。
2. 完整订单按兔配方、熊配方字典序枚举，分为兔配方小于熊配方的A池和镜像B池。
3. 第一个随机数小于0.5从A开始，否则B；随后同一RNG依次对A、B从末项向前Fisher–Yates打乱。
4. 五题交替取两池下一未用项，即一池3题、另一池2题；池各4/15/13项，无重试循环。
5. 五个初始订单选定后，仅第三档按题号逐题再消费一个随机数，以floor(random*candidates.length)选合法替代。其他档不消费这些随机数。

非法level按现行为回落1；seed归一与现rng一致。有效邀请seed范围1–999999999，普通入口沿用现随机范围。固定seed样例须有人工独立计算/固定夹具，不从实施函数生成自己的预期。

## 纯模块接口

新增packages/family/kitchen.ts，与motion同层；无wx、存储、计时、网络或音频。接口固定：

```ts
export type FoodId = "apple" | "strawberry";
export type GuestId = "rabbit" | "bear";
export type KitchenLevel = 1 | 2 | 3;
export type Counts = Readonly<Record<FoodId, number>>;
export type Orders = Readonly<Record<GuestId, Counts>>;
export interface KitchenTask {
  readonly rules: 2;
  readonly level: KitchenLevel;
  readonly orders: Orders;
  readonly changedOrder: { readonly guest: GuestId; readonly order: Counts } | null;
}
export interface KitchenState {
  readonly task: KitchenTask;
  readonly selected: GuestId | null;
  readonly plates: Orders;
  readonly orderChanged: boolean;
  readonly phase: "edit" | "served";
  readonly checked: boolean;
}
export type KitchenAction =
  | { type: "select"; guest: GuestId }
  | { type: "add"; guest: GuestId; food: FoodId }
  | { type: "remove"; guest: GuestId; food: FoodId }
  | { type: "serve" }
  | { type: "changeOrder" };
export interface KitchenFeedback {
  readonly orders: Orders;
  readonly matched: boolean;
  readonly guests: Readonly<Record<GuestId, {
    readonly matched: boolean;
    readonly missing: Counts;
    readonly extra: Counts;
  }>>;
}
export function makeKitchenTasks(level: number, seed: number): KitchenTask[];
export function createKitchen(task: unknown): KitchenState | null;
export function reduceKitchen(state: KitchenState, action: KitchenAction): KitchenState;
export function kitchenFeedback(state: KitchenState): KitchenFeedback;
```

createKitchen验证并复制任务和嵌套计数。校验非空非数组对象、rules/level/guest、明确两个食物的非负整数计数、对应档位池约束；1/2档changedOrder必须null，3档必须是上述合法候选。非法返回null，Page拒绝开始该题，不能把空目标当正确。初始两空盘、未选、未改、edit/checked=false。

state.task为只读原任务，当前订单只由task和orderChanged派生，Page不能另存可变权威订单。reducer接受构造器生成的状态，不承担外来存档恢复；运行时对白名单action/type/guest/food严格校验，不强转字符串，拒绝数组、对象、数字、__proto__等非法ID。非法/无变化返回原引用；不修改入参。

| 事件 | 合法条件及结果 |
| --- | --- |
| select | edit；只改selected，重复原盘无变化，保留核对反馈 |
| add | edit；guest===selected，盘总数<4，加指定食物一份，清checked |
| remove | edit；指定盘该食物>0，减一，允许非选中盘，selected不变，清checked |
| serve | edit；比较当前两盘四个计数；全对才served，否则仍edit；均checked=true，重复未变错单无变化 |
| changeOrder | edit且level3、未改；应用预定候选，保留盘和selected，清checked |

served后全部事件无效。feedback按guest/food给missing/extra及matched，orders为当前目标；Page correct只能来自phase===served，摆对但没主动送出不能下一题或发贴纸。

## Task与旧协议兼容

packages/family/src/index.ts的Task仅加可选kitchen?:KitchenTask；makeTasks(game,level,seed,kitchenRules:1|2=1)：三参调用保持三游戏完整对象及随机消费顺序，不加undefined字段。仅kitchen且rules2用新生成器，封装id:k0…k4、game:kitchen、target:0、visual:[]、options:[]、answer:""、reference:""、symbol:"🍎"及kitchen对象；新分支不从旧标量判答案。非厨房第四参不改原结果；非法厨房规则运行时返回空列表，Page须开始前拒绝，不能空列表走完成。

Page begin(game,level,seed,kitchenRules=1)保留旧内部调用，start普通厨房显式2；invited显式传解析kitchenRules??1。Page持当前规则供分享，不能从菜单或临时任务猜。

```ts
export type Invite =
  | { game: Game; level: number; seed: number; kitchenRules?: never }
  | { game: "kitchen"; level: number; seed: number; kitchenRules: 2 };
parseInvite(value: unknown, version: number): Invite | null;
formatInvite(invite: Invite, version: number): string | null;
```

四段version.kitchen.level.seed永远旧单盘k1，并返回原三字段对象；五段仅厨房末尾.k2为新玩法。长度≤45、level/seed/catalog精确版本校验保持；未知/重复/非厨房后缀拒绝。formatter验证合法字段和版本，非法返回null，调用者不得默默降为四段。新普通厨房分享.k2；旧邀请开始/完成后仍分享四段。邀请只传初始订单及可选替代，不传改单行为、作品、成绩或身份。

kids.onShow准备重定向及onShareAppMessage使用formatter，保留后缀；home已有验证后原串透传，无需无关重构。旧解析正则以$结尾，必须用已捕获的旧源码夹具实际证明拒绝.k2，正常回普通菜单，不声称旧端可玩新题。

调用方只在game===kitchen且kitchenRules===2时附规则字段；非厨房当前规则归一1。formatter返回null时分享普通首页、首次准备回普通游戏入口，不得把无效新厨房邀请默默改成四段；覆盖厨房→火车/花园切换后的分享与准备往返。

本批不改知识/来源/题库或canonical库，内容仍rev89/v58；不调用导入假增版本、不手改生成物。代码摘要变化使旧签收失效，即使catalog仍v58。候选称“v58厨房k2升级”，以精确Git与新manifest区分。

## Page、控件身份和奖励

主线独占kids Page TS/WXML/WXSS和共享入口。新kitchenAction分发器先active/clock，再task token/index/id及action/guest/food守卫；旧add/remove/serve明确拒绝k2，防止count===target===0误完成；next在k2额外要求规则state served。所有嵌套wx:for显式命名局部索引，不能遮蔽顶层题号index。

taskToken在新一组/换题、实际选盘变化、改单、成功serve、示范打开/关闭/重播、隐藏/再现、休息/退出边界旋转；同盘连续add/remove、错单serve、提示和示范帧不旋转，连续有效快速点击逐个处理。add携渲染时selected guest并对照当前选择，切盘后旧add不能落到另一盘；remove带明确guest/food，按种类取回而非漂移数组下标。成功编辑清旧checked提示，select保留。示范/帮助及示范重播/关闭同样校验身份；内部生命周期清理与用户按钮处理分开，不伪造事件。

前台编辑、提示、反馈、示范全计同一预算；事件与示范回调先clock，非法载荷也不能绕过到期休息。休息先作废控件与示范代次、清计时再切rest。后台只结算最后前台间隔，返回保留静态作品，不恢复示范；重复hide/unload不能改其他页预算。第五题成功后到期再next先休息，不能补发；跨完整休息旧next不得复活。

仅五题逐次主动送对并next，沿原链领取已有kitchen贴纸；错单、示范、改单、摆对未送、未完成退出不发。没有分数或成绩解锁、摄像/录音识别、真实送餐断言。

## 独立示范：10800ms

固定示例兔[2,0]、熊[0,1]，不从当前题取答案，不使用玩家state/plates引用。每900ms推进，帧0即显示：

| 帧/时刻 | 内容 |
| --- | --- |
| 0 / 0ms | 两订单、空盘 |
| 1 / 900ms | 选兔盘 |
| 2 / 1800ms | 兔盘放苹果 |
| 3 / 2700ms | 兔盘放草莓，突出可取回 |
| 4 / 3600ms | 取回兔盘草莓 |
| 5 / 4500ms | 再放苹果，兔盘两苹果 |
| 6 / 5400ms | 选熊盘 |
| 7 / 6300ms | 熊盘放草莓 |
| 8 / 7200ms | 突出送点心 |
| 9 / 8100ms | 主动送出，两客人收到 |
| 10 / 9000ms | 保持结果 |
| 11 / 9900ms | 保持结果 |
| 结束 / 10800ms | 清计时，保留静态结果及我来试试/再看一次 |

第11帧于9900ms显示，继续保持900ms，到10800ms才清除计时器。可立即关闭；重播从0且只有一个有限计时器；自动结束不关闭覆盖层、不恢复任何玩家动态行为。按钮带同一次示范稳定的taskToken及demoRun，帧不换身份，重播换demoRun。回调捕获demoRun/任务身份并核对可见/game/demo/预算；关闭/重播/换题/后台/休息后旧回调无效。示范不写玩家correct、题号、hint、改单或贴纸。

## 文件分工与验证

可分配实现：packages/family/kitchen.ts与tests/family-kitchen.test.ts，接口固定后独立负责。主线单写src/index.ts、kids三文件、Page/生命周期/协议测试、审核描述和canonical文档；不改动作页、音频、素材、声音偏好，home仅确有需要才动。

既有直接begin三参及重复事件的旧单盘回归保持；不要删除六处理器旧WXML身份断言。新控件单独按实际嵌套作用域验证。实施前已在未改引擎7951687捕获45组三游戏/三级/五seed完整JSON哈希及409-byte旧解析源码，artifacts/kitchen-legacy-puzzles-v58.json、kitchen-legacy-invite-v58.json；原样提交tests/fixtures并对照，不能从新实现重造预期。family-train-v37夹具保持。

packages/family和family页面已递归进manifest；新厨房模块补覆盖及单文件变更使旧签收失效断言。scripts/family-review.mjs更新双盘档位、旧邀请、示范和贴纸边界，CMS原维护流程不改；完整审核包明确未签收。真正构建仍≤1.5MiB，音频原预算不变。

最低覆盖：

- 独立穷举8/30/26及全部合法替代；固定seed映射、五题不重复和方向交替；旧45组完整JSON不变、原火车夹具不变。
- 错种类/客人互换/同总量不同配方拒绝；选盘/按种取回/容量4/一次改单保留作品，非法任务/action与不变引用、输入不变。
- 真实Page快速连续增减、摆对未送不完成、第五题奖励仅一次、旧处理器不能绕过新分支；所有旧事件跨选盘/改单/任务/示范/后台/休息失效。
- 10800ms独立示范逐帧及末900ms、稳定帧前按钮、重播单计时与旧回调；所有前台阶段预算临界、后台跨完整休息、重复卸载不改其他页。
- 新普通入口与新旧邀请/分享、首次准备往返和版本/非法后缀；旧端真实解析源码拒绝.k2。
- npm run check实际成功、packet/review真实重建、新manifest/产物/库与投影冻结，再对精确实现独立新会话评审、必要修复复评；无阻断按既有授权PR/CI集成和官方CLI内部预览。

原UI/资源STOP、3–6岁范围、匿名离线和无新身份/权限/服务器保持。不能用自动检查证明有趣；家庭试玩、双端/实际分享、不同具名真人精确来源/权利/适龄签收、新主题类目/隐私/平台审核仍待真实证据，不正式发布、不创建周期自动化，长期规模目标不缩减。
