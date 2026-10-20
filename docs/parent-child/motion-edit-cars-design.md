# 动作火车：在作品车厢上直接改一节

基线main bfb6b682c8ffb6d11df5a9f873ef7f8284578204（#137），rev102/v62、602项检查有效。点心表演候选已实际交付内部预览；用户试玩、听感/触感/趣味尚待，不凭工程提高60分。本批依据本轮Astra实际只读规划，完成暂停/到站→改指定节→主动再播放的完整创作路径。旧codex/motion-direct-edit只是e085基线和旧备份，没有可沿用的通过合同/实现；全部保留，本批新key motion-edit-cars。

## 阶段与可玩路径

- edit未填满：原第一组车厢按钮、当前槽“正在选”，第二组隐藏，原三动作/未填满禁播放。
- edit已填满：第一组仍按钮、当前槽“正在改”，第二组显示完整静态重复；原三动作替换，主按钮“从头开火车”。不新增“曾经播放过”状态。
- playing：两组静态车厢，仅真实当前拍标记，原暂停。
- paused：第一组每节可点，第二组静态；当前拍仍以cursor标记，不能把旧编辑slot误当当前拍。原继续和唯一下一拍保持。
- finished：第一组每节可点、第二组完整静态；原补格为主、换人再编保持。
- challenge/open/wrong/hint及challenge-result/right/skipped：两组均不可点改，缺口/姿态/ARIA只在原right后揭晓；原答/提示/跳过/换人和面板明确退出挑战的edit保持。不能以当前token伪造slot预览答案。
- demo/correct：原覆盖层/确认页与关闭/收贴纸保持，无新旁路。

暂停/到站直接点第一组某节，在同一作品舞台保全部moves/length/leader，进入该槽edit；选动作后由用户主动从头播放，两组相同源位置都变，其他位置保持。编辑/替换不自动播、不滚回顶、不确认现实动作或发奖。相同动作允许、未填满自动转下一空槽保持。没有新增按钮行/模式/素材/音乐/计时器/网络/权限/儿童资料。

第一组按钮沿原至少48px触面、2/3节等分/自然高度；编辑槽用边框及文字标记，暂停/到站不使用slot-selected。ARIA包含第一组、第几节、谁选、动作、点击改这一节；第二组仅描述作品。大兔子预览随当前编辑槽，无强制live region/焦点跳转。移除paused/finished面板重复“回去改一节”，挑战/结果保留该明确退出路径；其余控制主次、声音/退出/家人确认直达保持。

## Page实现

只改team Page三件、相关真实回归/审核说明及文档，纯motion.ts、motion-audio.ts、内容库/pub和所有资源预期不改。复用slot，不新增reducer动作或group身份框架。mainActions只为paused/finished加slot，edit沿用；严格integer(index)及0..length-1校验必须在任何编辑变更前，无效index保phase/cursor/作品/身份。

paused/finished在局部组合reduceMotion(state,edit)再slot，只发布最终状态；edit直接slot。成功仍haltMotion→motionUpdate一次最终作品，不发布中间edit、不scene、不playMotion。接受改槽作废旧tick/车厢/选择/面板事件；普通播放tick不换token，单motionToken与独立optionsEpoch职责保持。后续pick/play走原路径，填满替换保该槽，播放cursor0。

## 必须补齐的team会话边界

源码已确认team目前没有clearEpoch，clock直调childBudget，menu在clock后再次结算、home在onHide后导航；不能冒称既有守卫已保护。本批先在实际共用bundle/cache复现旧team→clear→prepare→freshPeer后旧首入口改写预算的问题，再做限team.ts的最小修复，复用familyClearEpoch，不改family.ts/存储schema或新增预算API。

onLoad捕获_clearEpoch；validSession检查同代且playReady。invalidateTeam只清本页：隐藏并递增既有代次、停预算/播放/示范timer与音频/监听、清旧作品/确认/面板/pending，不childBudget/写存储/导航/scroll，不经scene。clock(settleHidden=false)在任何childBudget前核可见性与session，失效返回false供调用者停止；所有既有clock调用点须早退，尤其menu不能在清理后继续childBudget(false)、home不能继续goHome。onHide仅原visible且有效同代时以明确settleHidden结算；旧预算/播放/示范回调均拒绝，不暂停fresh页。

onShow是接受新代次的真实显示边界：发现epoch变化先清旧作品/pending，再按当前playReady进入空菜单；不复活旧c4/确认/直达请求。同代普通后台保作品并暂停，清除失败不增长epoch、不误删有效作品。新合法activity首次准备/休息/一次消费逻辑保持；旧pending已清，未准备时原条件自然短路不调用childBudget(false)，无需peek。准备撤销同样清旧作品，但当前新合法首次请求的pending需局部保留到原准备导航，不丢合法URL。

原音频factory/option/error/interruption回调先核session，旧回调只清旧页；不重启旧声/提示、不碰fresh音频/预算。home在onHide后再次核session，防原生清理同步重入清除后继续导航。scene的setData完成scroll捕获clockRun/clear代次并核当前可见/有效session；晚到旧完成回调不滚新页。真实onShow可重建空菜单；旧异步回调不得主动调用onShow接受新代次。

## 验证与交付

精确合同先fresh独立方案审查，无阻断再实施；完成后另一fresh精确实现审查，发现修复需复评。无独立模块不为并行造任务，父线统一Page/共享测试/Git；可按明确非重叠TS和模板责任分文件，使用前确认实际必要性。

真实可见按钮覆盖paused/finished×2/3节×两leader×每槽：一按定位、保其他位置/无自动播，替换后主动播放4/6拍，两组只有该源位变；AB/AA/ABC/AAA与大图/稳定节点保持。逐阶段控件集合校验新增length个槽、面板少一个edit，第二组无handler，填满edit双组仅一编辑标记。挑战所有gap/open/wrong/hint/skipped无槽按钮、伪造slot拒绝/缺口与neutral保持、right才恢复；显式退出后旧answer/hint/skip拒绝。非法index、旧token/pick/resume/slot/面板/tick，后台/休息/示范/确认均不能偷改。

实际共用bundle/cache先红后绿：旧team清除再准备freshPeer后，以旧slot、预算/播放/示范tick、hide/unload、menu/home、音频/scene完成为首入口，断言零新增存储写、预算/偏好/贴纸/导航/scroll不变及fresh计时/状态保持；不能用每页独立打包替代。清除失败保作品，同代后台保暂停，真实重显清旧菜单，新合法固定入口准备/休息/pending不回退。共享包原kids→motion直达链增加改槽再播放、唯一family实例、无网络/cache完整性保持。

样式须核原button全局级联与当前拍/编辑标记，非原生断言不当像素通过。规定定向、完整npm run check、family:packet/review，核库/pub/全部音频资源逐字与rev102/v62、111知识212场景题113来源、100作品56节选0全文保持；真实manifest/dist/1.5MiB及固定未签审核包。两树64本批旧件已备份，保所有旧分支/候选/冻结/QR；禁止直接读/hash/copy/print/overwrite/commit project.config.json。检查/精确独立审查通过后已有授权push/PR、精确head squash合入、PR/main双CI、主树同冻结build/packet/review和官方CLI内部预览；raw微信log/info/QR仅主树、跨树白名单元数据，无upload/release/自动化。

原UI/来源STOP不解除，不用browser/桌面/CDP/账号或替代API。真实小屏/大字/读屏/首触发现、动作音乐/触感/家庭主动修改重玩、不同具名人精确来源/素材/适龄签收、3养育者含祖辈/3个3–6岁家庭、双端分享/平台和长期规模目标仍待；工程不证明好玩或提高60分。
