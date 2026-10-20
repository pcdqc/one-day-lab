# 举着水果串逗兔子，再亲手送到嘴边

增量范围说明：本文件为历史水果串合同；本批snack-scoop-design.md仅替代其中“果泥轻点保持”的范围，新增果泥舀勺/临时杯量和原轻点替代。原串外区停放/消费/身份/预算及全部历史证据保持，不把本文件的旧通过套用新勺。

2026-10-20。基线main 47556cbb11d83da741651665427f8ec9ef153920（#126），隔离分支codex/snack-play。用户要求有趣好玩并由主线决定实现；Astra只读核对实际规则、Page三件和相关测试，建议增加孩子直接操纵物件与角色关系的玩法。须先精确提交fresh独立方案评审，再实现、验证和另一fresh精确代码审查/必要修复复评；沿已有授权PR/CI合入和官方CLI内部预览。不是正式发布或家庭趣味通过。

## 可玩的因果

保留原放0–3份苹果/草莓、串/逐份压泥、送出、逐口尝、重做保配方。只在served的水果串增加直接单指拖动：抓水果串往左/右/上举，物件连续随手移动，兔子头、眼和手随真实位置朝向，不能只切三张表情。松在别处停在那儿，兔子静态望着，不催促、不判失败；再次可从停留位置拿起。松在嘴边的宽容接取区且本次有实际拖动，才沿现有taste同步消耗下一颗，剩余水果串回手边；最后空签停住。不添加偏好、饥饿、耐心、评分、奖励、随机或自动连玩。

单独轻点入口沿现有“尝一口”语义：串图形作为拖动面，其下原caption位置是原生button“尝一口”，有明确ARIA、同样逐口消耗；触摸面不绑定tap吃，尾随tap不冒泡到caption。这是Astra方案的实施细化，避免手势end与原生tap双吃，不强制精确拖动。果泥仍可直接点杯尝；不改变花纹、胡子或压序。标题提示只一句“举起水果串，送到兔子嘴边”，不加说明墙/确认步骤。非served的串没有手势或尝控件；空签/ready保持可见。

## 几何、呈现和权限

使用已安装微信类型声明的TouchEvent touches/changedTouches（identifier、clientX/clientY）及wx.createSelectorQuery().select().boundingClientRect().exec()：坐标均为相对显示区域的px。不新依赖/权限/网络，不估算设备宽度、不读账号/系统敏感资料。触摸开始时查询当前页面scene、串拖动面、实际下一颗水果及固定宽容嘴区四个布局框；查询失败/空值/非法几何则取消拖动，轻点入口仍可用。不重试访问边界。

嘴区为场景内不随兔子姿态改变的非交互定位框，围绕中立嘴部约100×90rpx，容纳有限头部姿态；可在拖动时显出接取轮廓，不能冒充错误提示。纯几何模块packages/family/snack-drag.ts接收四个{left,top,width,height}、起始offset{x,y}和pointer delta{x,y}；输出offsetX/Y、followX/Y（-1..1）、inMouth。以拖动面完整布局框约束在scene内，以实际下一颗水果中心是否在嘴区判定接取；最大位移/姿态有界，几何/输入非有限或尺寸不合法返回null。以当前起点加delta计算，不累计漂移；持有一套起始测量，拖动中不逐帧query或写budget/storage。

Page data只存dragX/Y、followX/Y、dragging展示字段，私有手势存当前token/showRun/clearEpoch、单指id、起点/当前坐标、起始offset、测量及最新投影。移动setData仅上述小字段，不publish、不轮换业务token、不重挂keyed cue场景；无新timer、动画结束回调、物理引擎或音频。位移/姿态本身就是静态结果，减少动态仍完整；有限现有进食动画只表现消费，不能驱动消费。移动结束外区保位置和视线；成功消费、任一正常业务操作、取消、多指、hide/show、rest/clear/unload均清手势和位置/视线。无作品持久化或schema变化。

## 寿命不变量与机制

假设→机制→不变量→失败方式→验证：触摸/测量/渲染可异步迟到→会话对象同一引用且绑定已渲染token、showRun、clearEpoch、可见/prepared/served-skewer，先校此身份再可能clock/budget→每手势最多消费一次、旧页零额外写/导航→旧query/move/end/cancel或同一手势尾随tap多吃/抢新预算→真实Page异步查询及共享bundle/cache复现。

start仅当前已渲染拖动面、恰一指且有限坐标可建会话；start先合法身份再clock，并重核阶段/预算。query迟到仅该同一会话仍当前才采用。move恰同一指，其他指/非法事件取消；可缓存最新pointer供query完成后投影，若end先于query则取消、不延迟吃。end须changedTouches恰原id且touches为空；直接用实际结束坐标重算，超过8px实际位移且inMouth才先清会话，再沿现有clock/token/phase守卫taste一次。移动/旧query不得调用onShow、导航或预算写回。cancel不吃，清当前展示；无当前会话的旧cancel不能清新手势。所有事件携带开始时的snackToken；每次有效手势结束/取消（包括测量失败或过早end）均以现有publish轮换token，外区结束仅恢复刚才的展示位置，不改业务；移动中不轮换。这样下一次拖动使用新token，上一手势同id的旧end/cancel/start/query不能碰新手势。现有publish/显示轮换让旧事件失效。

正常hide/show保原recipe/method/consumed/pressedIndices，但取消拖动并静态回手边，不回放、不补吃。清除/撤销准备/休息/unload沿原合同清作品；clear之后的旧手势/测量只局部清理自己的页，不写默认预算/不抢freshPeer。重做仍回editing保配方并清进度/消费。触摸区域用catchtouchmove限制局部滚动，区域外正常滚动；不使用长按或动画完成事件。

## 分文件实施与验证

一位6.1 Sol可只写纯几何模块及tests/family-snack-drag.test.ts；父线独占Page三件、共享Page/cache测试、审核脚本和文档/集成。纯业务snack-shop.ts及旧页/库/pub/音频/邀请保持。当前有效459检查不无变化重跑；改变后定向、完整npm run check、family:packet/review，实际摘要/产物与1.5MiB预算。两树各49旧件已保存，历史文件只前置增量。

1. 纯几何冻结输入、左/右/上/边界、实际第一颗而非整串中心接取、外区、非法尺寸/NaN/Infinity及从停留offset再次拖动，无累计漂移。
2. 真实模板手势与异步query：左右/上举有物件坐标和对应头眼手投影；外区不吃且停留；落嘴仅吃真实下一颗并归位，最后空签；caption轻点同样逐口，拖动面无tap消费。查询前松手、旧query、重复end、取消/多指、未渲染/旧token、hide/show、重做、退出失败和预算边界均不能多吃。保留原两做法/花纹胡子/按原顺序消费全部断言；旧禁止bindtouch断言只放开本次明确四事件，继续禁止长按/动画完成驱动。
3. 真实共享bundle/cache扩手势首入口：clear→prepare→freshPeer，首旧start/move/end/cancel/query回调以及旧预算/隐藏/卸载/退出失败零额外写/导航，不抢fresh预算；旧回调也不能清fresh同页的新手势。复用所有原cache边界，不以独立harness替代共享证明。
4. 审核包明确新手势与原生待验，库rev97/v60/109知识205场景题109来源/100作品56节选0全文不变。不假增版本、知识或研究。预计82输入、46产物，以实际构建为准；只点心三产物改变，其他43含音频保持。检查和精确独立代码审查通过后按授权PR合入/双CI，主树build与冻结一致，仅官方CLI open/preview。

原生触点/滚动冲突/嘴区宽容/坐标时序、小屏/字号/读屏/减少动态和真实孩子主动改变举法仍待；工程模拟不是好玩证明，60分不凭本批提高。不同具名真人精确来源/权利/适龄签收、家庭/双端/实际分享/平台发布与长期整体目标保持。UI/资源STOP不解除；禁止浏览器/桌面/CUA/CDP/账号连接器/旁路，无upload/release/自动化。绝不直接读取/哈希/复制/覆盖/提交project.config.json，全部历史分支/工作树保留。toy-selection研究候选仅本机保留，本批不导入。
