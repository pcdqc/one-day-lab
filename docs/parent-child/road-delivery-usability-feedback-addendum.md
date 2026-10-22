# 理解与恢复优化：反馈一致性补充合同

2026-10-22，基于产品初评turn01a16386-901b-7282-b251-6b7fcadc31bd。主合同road-delivery-usability-plan.md保持冻结，本补充正式Astra PASS后实现。

1. 同一roadRecovery只读分类统一控制：只有实际game.status=gap且recovery=station才禁用/弱化继续，将重试按钮标为rd-primary。现有两行恢复原因和aria持续可见；edit/connected继续正常，运行/暂停/其他状态不变。handler对station run作防御拒绝，运输reducer字节不变。重试88/100px与安全区/触点不变。
2. gap且connected时，Page反馈样式使用neutral ready；scene新增可选presentation.suppressGapMarker，仅控制棕色断口出口圈。Page.draw每帧根据当前实际只读分类计算，不由用户偏好或旧缓存决定。规则car.edge/status和真实停点、车身位置/动画/唯一owner全部不变。其余gap/loop/empty颜色保持。
3. 新纯/Page/renderer回归覆盖station继续不可用且retry主强调，edit/connected可继续，修后圈隐藏且状态不变。不因隐藏圈改规则或预测送达。
4. 原生最终版本补验375大字station主强调/禁用，375标准零库存缺路修后neutral且无圈；布局/素材/手势未变的C2六组受影响路径可明确复用，余下430标准归还/430大字全按钮两份补最终版。C2背景稳定/两来源重试/锁定拖放等有效证据按不变范围保留，不冒记最终版重新执行全部。
5. 两项是实际产品呈现改进，不宣称真人理解/趣味提升。完整check、官方编译、独立代码复评、同量尺最终产品评分和授权交付链继续完成。评分目标不变且不预签；全部配置/记录/休息/账号权限/浏览器CDP/STOP/无手机码/不分享发布边界保持。
