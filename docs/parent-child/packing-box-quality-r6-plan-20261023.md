# 咔哒出发箱 quality-r6：PK-1 限定实施合同

2026-10-23。依据父线独立Astra `artifacts/gamehouse-quality-r5-astra-plan/review.md` 的PK-1 APPROVE实施；审批报告精确SHA及r5审计指纹保存在 `artifacts/packing-box-quality-r6/base-inputs.json`。原冻结六关方案及其历史PASS回执保持原字节。

只修改Page成功/未变结果的消息投影，测试及本款文档：

- 有效stow真实编辑：使用本关验证过的物件ID显示“书已收回桌面。”，不沿用“已放好”。
- commit真实编辑：保留“已放好。”。上述真实编辑若清除当前revision已有通过戳，追加“装法改变，原来的试拿结果需要重试。”；只有everComplete而无当前戳，不追加清戳提示。
- stow返回unchanged：明确“书已在桌面，位置没变。”；同位置/朝向commit仍为“位置和朝向没变，试拿结果保留。”，不暗示新编辑。
- 拒绝操作不冒充收回或落位；撤销仍说明新版本需重试；return仍按快照全部放回，不与单件收回混淆。
- 物件名从action的已验证本关ID取，不从可能变化的旧选择拼接；旧关/失效token/隐藏事件由原守卫拒绝，不产生新关反馈。

不改模型、revision/history/passes/everComplete、清选择时机、布局/滚动、WXML/WXSS、共享runtime或记录。PK-2维持DEFER；PK-3维持REVISE，不禁合法B、不改同版双通过，也不以本次文案修复宣称难度或趣味提高。

验证使用真实Page+实际WXML+真实family facade的合成Map环境，覆盖无戳/有戳收回、正常落位、未变、撤销、快照返回、非法与重复收回、旧关及隐藏事件；复用既有Page回归。补当前产品的定向类型/独占bundle检查。模板/样式/模型不变时复用其有效证据，不重新生成共享内容或重复全仓检查。

父线负责新代码独立复评、整合工程检查和320大字受影响长反馈的原生验收；本线VM不能签原生或真人理解。六关长期目标及因果20/首次发现20/操作恢复20/反馈15/视觉15/后续决定10、96分目标保留，score=null。
