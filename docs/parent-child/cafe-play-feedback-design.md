# 点什么，兔熊就演什么

2026-10-19；基线 main b3baae4d01e308c5236a0faded7765d4c04d30a6（#106）。用户把玩法与排版交主线，重点有趣好玩；本批由 Astra 只读规划，固定此合同后另 fresh Astra 独立方案审查。原持续目标与正式发布门槛保持。

## 体验与范围

已有小店自由点单、同单/纯品、每位1–3份、主动交接、逐客主动收到、拿回整盘、换人/保持同人重编全部保持。新玩法是订单决定客人的小把戏，点单即可预告，真实收到后由玩家主动点该角色表演；不复制 k2 固定招呼接力，不增加题数、分数、解锁、库存或偏好。

游戏约定：只有苹果→`○ 圆圆滚球`；只有草莓→`△ 尖尖小屋`；两种都有→`○ → △ 变个造型`，表演先圆后尖。份数不决定表演价值/时长或奖励。短说明“苹果玩圆圆，草莓玩尖尖，放一起就变一变。”仅是原创假装造型约定，不是食物形状、口味、营养或教育效果主张。空单不出现已编好造型。

兔双手画圈/耳合尖顶，熊圆抱/双手屋顶；原生 view + 局部原创 CSS 绘制。点单时显示造型图和名称；收到后头部变唯一新增玩法按钮“点兔子演圆圆滚球”等，可仅收到一位就看它演，另一位继续装盘。表演≤1200ms，不自动播放，不消耗食物/改回执/推进阶段。角色和造型名始终有静态表达，混合有明确先圆后尖图；减少动态时无需运动也能理解。

每个有效选盘、放入、取回、错送、收到有目标明确的有限回应：选盘倾向自身订单，新增一份轻弹，错送指订单且保留差额帮助，收到张手。非目标不重新播放。普通选择/增减回应≤700ms，错送/收到≤900ms。所有动画一次有限，无 JS 新计时器或动画结束回调。双方收到后邀请“换伙伴点单，会演什么呢？”；换人/重编不等表演结束，也可原单再做。

仅新增 cafe 体验投影和本页表现，不改 cafe.ts、kitchen/kids/team、预算/存储/分享/入口、库/发布投影或音频。匿名离线，无新身份/权限/网络/外部素材。没有新增知识或新题，不虚增 rev90/v58。真实小屏、造型辨识、读屏/减少动态与家庭趣味待验，不据工程通过上调60分。

## 纯投影固定接口

新增 packages/family/cafe-play.ts，type-only 复用 CafeState、Counts、GuestId：

```ts
export type CafeTrick = 'round' | 'roof' | 'round-roof';
export interface CafeGuestPlay {
  readonly guest: GuestId;
  readonly trick: CafeTrick | null;
  readonly title: string;
  readonly symbols: readonly ('round' | 'roof')[];
  readonly posture: 'idle' | 'selected' | 'retry' | 'received';
  readonly canPerform: boolean;
}
export function cafeTrick(counts: Counts): CafeTrick | null;
export function cafePlay(state: CafeState): Readonly<Record<GuestId, CafeGuestPlay>>;
```

counts 为原 cafe 合法订单计数，不新增运行规则或接受不可信页面数据。零份返回 null；正苹果无草莓 round，正草莓无苹果 roof，两种正 round-roof。空单 title=''、symbols=[]；其余 title 分别圆圆滚球/尖尖小屋/变个造型，symbols 对应 round、roof、round→roof。姿态 received > retry > selected > idle；received/retry 仅 cook|served 的真实回执驱动，其余阶段不推断已收到。canPerform 仅 cook|served 且目标 received；不得以 matched、帮助或演示推断真实完成。投影不改状态，无时间/随机/存储。

## Page 身份与临时回应

新动作 perform{guest} 不进入 reduceCafe。完整先 visible→clearEpoch/playReady→clock→cafeToken→真实 play 阶段及 guest 白名单，再看 cafePlay.canPerform；拒绝示范/说明/休息/未收到/摆对未送。有效 perform 轮换 cafeToken 拒绝排队重复，订单/盘/选中/帮助/回执保持。再次主动按当前按钮可重演，更新本客 cue；不会排队。

每客独立临时 cue `{run,kind:' '|select|add|remove|retry|received|perform,snackKey}`（空 kind 实际用空串）。单调 Page run 仅用于该客内部非交互动效节点 wx:key，不重建整张桌子/角色按钮/盘与水果按钮。普通连续 add/remove 含 retry→editing 保持原 token；精确新增 food+index 轻弹，取回/选中不伪造新份。无效/同引用动作不产生 cue。另一客 cue 的 run 保持，更新非目标不重演。

takeBack 清目标 cue 与收到姿态，另一客保持。commit/start、重编/换人、进入/离开、示范开/关清全部 cue。hide 清 cue，show 保留静态作品而不重播；rest/clear/unload 依旧清作品。所有前台阅读/观察/表演计同一 childBudget，旧 token/页面/示范回调不复活。没有新定时器、成绩或存储字段。

14×900ms 独立示范原时长/帧序与玩家隔离保持，只在原收到帧静态展示该示范订单造型；不自动演出或写玩家 cue。主循环退出和导航失败恢复原契约保持。原 UI/资源 STOP 保持，不用浏览器/桌面/CDP/直 API 补证。

## 文件与验证

6.1 Sol 可独占 cafe-play.ts 与 tests/family-cafe-play.test.ts；父线独占 family-cafe.ts/wxml/wxss、tests/family-pages.test.mjs、审核脚本和共享文档。cafe.json 不需改则保持。先固定精确方案审查，再实施；44旧产物/库/pub/review已在两树 pre-cafe-play-feedback-build 保留，绝不读/复制/哈希 project.config.json。

纯投影枚举9配方81对、两位互不干扰、同单/纯品等价、空单/各阶段/姿态优先级、匹配未送禁表演、不改输入。Page 实际模板验证三造型预告/送达角色原生按钮/单客可演/重演/旧token与非法客人拒绝/不改局/立即换人、连续增减、目标精确新增、非目标不重播、拿回/重编/示范/hide-show/rest/clear/预算。CSS 所有动画有限且≤约定时长；明确类选择器与减少动态 !important 覆盖，不能用通配符。保留既有原生按钮/触点与无嵌套按钮断言。

受影响定向及 npm run check、packet/review，量化 manifest/真实构建≤1.5MiB、库/pub/旧静态保持。固定精确实现交另一 fresh 上下文独立代码审查，修复复评；授权 PR/双 CI 合入、主树同步与官方 CLI open/preview。只限内部预览，不 upload/release；实际 native/家庭/双端分享、不同具名真人签收精确摘要及平台条件仍待证。
