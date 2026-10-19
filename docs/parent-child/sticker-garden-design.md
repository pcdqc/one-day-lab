# 我的贴纸小花园：可保留的自由作品

2026-10-19，基线main a41c0a549f968099162e1f91d804de1de3200ebf（厨房图示帮助PR #98已交付）。goal要求贴纸装饰，当前只有四类奖励ID/计数，没有可摆放作品。Astra只读规划后由主线固定本合同，独立新上下文评审通过才实施。自由创作与作品变化是新增行为；好玩、原生布局和家庭理解仍待实证。

## 作品和入口

- kids新增decorate场景，名称“我的贴纸小花园”，与答题“图字小花园”区分。把菜单贴纸计数行改为≥64px次入口“小花园 · 摆一摆 →”，放在难度设置之前，不新增大游戏门。完成页增加次入口，去生活里玩仍主按钮；零奖励也能直接进入，不要求先答题。
- CSS草地/围栏背景内3×3固定九格，每格真实button至少64×64px；无拖拽/长按/精确坐标。材料盘四列可换行，每项≥64px。320px宽允许自然纵向滚动，不压缩触点硬塞首屏。使用既有emoji，不加图片/声音/震动/网络或权限。
- 基础sprout🌱、tree🌳、sun☀全部开放；已有kitchen🍎/train🚂/garden🌼/team🤝奖励仅作附加材料，只显示已获得种类，无锁位或刷题提示。每种可重复放，不消耗奖励，不计分、不发新贴纸、不解锁其他游戏。
- 先选材料再点任意地块放置/覆盖，材料保持选中；独立“取回”工具将所点格置空，不用同图案点击隐式删除。“撤回刚才”只还原最近一次实际布局变化，随后禁用；空格取回、放相同图案、选材料和保存重试不改撤回记录。无清空/重做栈。
- 舞台直接响应，静态图示“选一个 → 点地块”，选取回时写“点地块拿下来”。不另造运行/观察模式或新定时示范。退出/休息始终可达；视觉、读屏和儿童无需读字能理解仍待实际验证。

## 纯规则与存储接口

packages/family/decorate.ts，单独纯测试；无wx/时钟/存储依赖：

```ts
export type DecorationId = 'sprout'|'tree'|'sun'|'kitchen'|'train'|'garden'|'team';
export type GardenCell = DecorationId|null;
export type GardenLayout = readonly GardenCell[]; // 严格九格
export type GardenAction = {type:'place'; index:number; decoration:GardenCell};
export function availableDecorations(earned:readonly string[]): readonly DecorationId[];
export function normalizeGarden(raw:unknown, earned:readonly string[]): GardenLayout;
export function reduceGarden(layout:GardenLayout, action:GardenAction, available:readonly DecorationId[]): GardenLayout;
```

available固定基础顺序后按kitchen/train/garden/team顺序去重，只认严格字符串。normalize：缺字段/非数组/长度非9为九null；长度9时逐格严格ID，未知/未获奖励置null，其他合法格保留，不做String转换，不改入参。reducer只接受九格状态、合法action/type/0–8整数、null或当前available中合法ID；非法/无变化返回原引用，真实变化复制数组。奖励可重复使用，无库存概念。

LocalState仅增gardenLayout，沿用family-play:v1，不改内容版本/邀请。readState依当前严格字符串奖励集合恢复布局；旧stickers顺序/重复兼容，但不再以String对象放行奖励。新增saveGarden(layout):boolean，先读最新LocalState/奖励，严格验证九格及可用ID，仅patch布局，绝不回写进入花园时捕获的整状态；预算、收藏、声音和奖励等不被旧快照覆盖。

## 草稿、保存失败与清除

- Page私有作品与共享存储分离：layout、previousLayout|null、selectedTool（DecorationId|'take'）、saveStatus(saved|unsaved)、loaded、observedClearEpoch；仅布局落盘。每次实际编辑/撤回先显示，再saveGarden；成功标saved，失败保留内存作品/撤回并持续提示“这次摆好了，还没存到本机；离开本页可能丢失”，提供“再试保存”。下次实际编辑也可重新保存；无变化不隐式重试。
- 只有明确saveGarden成功才改saved；普通预算tick/其他偏好写入不替作品重试，不缓存整LocalState，不能悄悄保存失败草稿。普通hide/show、同页菜单和休息保留内存草稿，重进decorate继续同一作品；卸载后只恢复最后成功保存布局。
- family.ts运行期clearEpoch（导出只读getter）在clearFamily成功删除记录后递增，并清预算兜底；头像/记录删除失败不递增。旧Page onShow及装饰操作前检测epoch变化，立即丢弃作品/撤回/失败草稿，重新执行playReady门槛，不允许旧页复活已清作品。clearEpoch不落盘、不入分享，不是用户身份。
- 我的清除说明、operations和产品页短说明明确包含小花园摆放，仅本机、无自由文字/照片/身份/成绩、不上传或分享。无退出拦截/强迫保存确认。

## 写入失败时的休息预算依赖

已用实际split CommonJS共用模块基线探针复现：存储持续写失败，kids活动300001ms后仍game、再到team活动300001ms仍无rest（5分钟限额、磁盘used仍0）。证据artifacts/sticker-garden-budget-baseline.json及同名mjs，退出0表示成功复现缺陷，不是产品通过。新花园允许失败后继续创作，必须一并修复此依赖。

family.ts只增加Budget|null的待写内存兜底：无待写时用readState磁盘预算，有待写时以它续算，limit仍用当前本机偏好；每次childBudget先tick、设置active，再仅尝试保存最新预算。失败缓存该预算，成功清缓存。其他patchState不携带草稿，也不清待写预算；运行中换kids/team/App应共用兜底。仅预算写失败连续期间抑制重复toast，首次仍提示原保存失败；普通偏好/作品保存失败照常反馈。无需通用存储框架。成功clearFamily清预算兜底，失败保留。

沿用wasVisible/clockRun守卫，旧/重复hide不能暂停其他活跃页；后台结算末段后停止，跨完整休息后回菜单不能复活旧事件。此修复针对写失败；整个进程关闭后无法承诺未写预算留存，读取失败时仍按既有默认恢复规则，不虚构跨重启保证。

## Page事件、场景与预算

- clock活动集合加入decorate，静态观察/选材料/编辑均累计；菜单/完成不累计。进入前、每个动作及计时回调先检查限额，达到限额立即现有rest，保留静态作品、使旧事件失效；自然休息结束回菜单。
- gardenAction统一分发open/tool/place/undo/retry/menu/home。先_visible→同步clearEpoch并重验playReady→clock→合法场景→当前gardenToken→严格action/payload。非法事件也先结算预算；无token兼容入口。open仅menu/done且有playReady，其他动作仅decorate。清除导致未准备时直接回原准备流程，不把旧草稿写回。
- 专用gardenToken在进入/退出、材料切换、真实布局变化、撤回、hide/show、clear、休息切换以及begin/openMaker等离开原入口的场景变化时递增；普通clock不递增。真实WXML绑定token/地块索引，不以循环局部index代替题号。连续摆多格须使用当前界面身份，旧视图排队事件不重复作用；保存重试不改变布局/token/撤回。
- 打开装饰停止旧maker/demo、清shareReady，不修改题组/难度/seed/index/奖励。装饰回菜单再选游戏走原begin。onShareAppMessage在decorate像maker只给通用首页，不泄露作品或残留上一局邀请。topbar/退出用带身份gardenAction，成人长按沿用原入口；所有旧游戏/邀请/贴纸链保持。
- 反向入口也须守卫：decorate期间旧start/invited/begin/openMaker/menu/home入口一律不改变场景/作品/题组/导航，仍先按当前活动结算预算；达到限额也不能借旧导航覆盖rest。decorate的返回/休息由已校验gardenAction调用专用内部导航，不能因复用无身份menu/home留下旁路。其他旧场景行为保持；始终可用的成人长按仍按原路径离开。明确覆盖menu或done时捕获旧入口→打开decorate→旧入口迟到，尤其旧home不能卸载失败草稿。

## 文件责任与验证

可分文件并行：6.1 Sol只负责decorate.ts+纯测试，接口固定后实施；主线单写family.ts/预算/清除、kids三文件、Page与实际共用构建回归、mine说明、operations/摘要/审核与文档。新纯模块处于现有packages/family递归manifest范围，实际核对摘要覆盖；不手改库/生成物或假升rev89/v58。

最低验证：

1. 纯规则九格/全部材料、覆盖/取回/无变化同引用、输入不变、非法类型/索引/ID、未获奖励/脏存储/奖励去重。Page撤回一次、无变化保留撤回、基本材料零奖励可用，不影响原奖励。
2. 实际WXML条件/循环/aria-label求值覆盖9地块、调色盘、取回、撤回/重试disabled与入口场景；失效token/空非法事件、跨选择/编辑/undo/重开/后台/休息。增加旧menu/done入口反向进入decorate测试，场景/草稿/题组/导航不变，旧入口到期先rest；不是原生布局证据。
3. 成功保存/脏存储恢复、失败本次可玩/撤回/显式重试、预算tick和其他偏好不偷偷保存草稿或覆盖已存作品；同页菜单/后台/休息保留，卸载仅恢复持久化作品；成功clear清旧页并重做playReady，清除失败不伪称成功。
4. 新场景临界限额、后台跨完整休息、重复hide不改另页、旧操作不补保存/奖励，原题组/邀请不变，decorate分享首页。
5. 用实际bundleMiniProgram和同一同步模块cache验证：首次预算写失败仍累计、kids→team/App共享预算、恢复保存最新预算、clear成功/失败和旧页时钟边界；单Page独立bundle/VM不能代替跨页证据。
6. 复用原223有效基线；实施后定向及npm run check、packet/review，真实manifest/产物/字节和未签收审核包冻结，库/投影/音频精确不变，再精确代码提交独立新上下文评审、修复复评、PR/CI授权合入和官方CLI内部预览。两树各40实际旧件已备份，敏感配置排除，保留所有旧成果。

原UI/资源STOP、匿名离线、3–6岁范围与无新系统权限保持。家庭/真机/实际分享、不同具名真人精确内容/权利/适龄签收、主题类目/隐私/平台和正式发布仍待真实证据；持续目标与长期规模未完成，不创建自动化。
