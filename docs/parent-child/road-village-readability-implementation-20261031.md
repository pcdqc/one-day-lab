# 拼路短屏提示：实施与证据

2026-10-31 17:15。已同步并补240大字L1/L5/L6有限原生；320切换遇自然REST，更多尺寸与独立原生审查仍待，不提供新的验收候选。范围仅为短屏提示的两项颜色声明；没有重做整个场景或改变玩法。

## 合同与实现

具体方案输入见[提案](road-village-readability-proposal-20261031.md)，SHA efae17114fcb287a5b96bb3c1a0ce8b24e23c019c4807dbabe91aeaccf3a5185。新方案角色01a1902b-d9a4-71f2-840f-dc3819e59720的R1限定通过，父线已读全文；报告在Documents/Codex/2026-10-31/road-readability-concrete-review-20261031/outputs。核5项hash、实看两张历史图及实际WXML/CSS，旧图不是新头原生验收。已记录基线OBS-1：完成态仍显示“点材料”但材料盘已收起；不属于本次两声明新增，未据此扩张范围。

实现a889fe661dc42ed6ba3bb88d3cce02453af7d68e，base69bd02bc823966dfda55a08ceed38973c5de5432。仅`miniprogram/src/subpackages/road-delivery/play/play.wxss`一行：`.rd-scroll-hint`色改#253b34，加不透明#faf7eb；保原padding2/12/6、18/22字号、24行高，DOM、格与触点、scrollViewport及全部TS/模型/图片未改。提示是随内容滚动的说明，不是新按钮或浮层。375固定分支不渲染它。

## 工程与后续关口

授权Terra/medium执行两命令均0：`npm run check`1384/1384、fail/cancelled/skipped均0；`inspect-road-readability.mjs r1`官方WCC复用17、新编0，WCSC新编1/复用17均0。父线读日志/verification、对water-station-build-r3逐项比较，220源只有road WXSS一项变化，157产物亦只该WXSS变化。input2100ba589c7f6bc465b33597c9bfbeea2feaa259c53ec0d73d76bd9fe5a05824；主包1,444,708B、拼路646,505B、总3,900,991B，余293,313B。无新素材、依赖或运行数据收集。

ART为`artifacts/gamehouse-product-20261029`。`road-readability-code-packet-r1.json` SHA20f2b51d674fb474adf5bccd4d1ffec692bce72127e8007ca45a0619489a722e。独立新代码角色01a1903a-283e-77f1-abf9-aa73906cc499的R1限定通过，父线已读全文；实际核准确base/head、7项packet hash、完整220/157及旧运行377项，复用编译作有界追溯，不把35项说成全新编译。报告在Documents/Codex/2026-10-31/road-readability-code-review-20261031/outputs。

非阻塞EVID-1保留：汇总脚本解析TAP后将check.exitCode写死0，该字段不能独立证明整个npm进程退出0；本轮实际退出码依据确定性执行子代理的两命令回执，父线另实读完整构建末尾，评审接受为主线转述而非自己采集的进程状态。没有因文档表达限制重跑同样检查；后续执行应保存原始退出码。OBS-1保持基线非阻塞，不在本次修改完成提示。

`sync-road-readability.mjs --preflight`已通过，实际运行仍d5b898f；对旧water build-r3→新road build-r1比对全部220/157，只计划两项source/dist road WXSS，尚未apply。旧hash2312407fb964d3151b786413ff8595ee379ca94bd654203ab9f76d19cdaaf6fd，新366d511c2d51042401b28a69d03f2e2f9a51ea11e8f58414da40a0acd66688d1。代码门后才apply，保备份/单文件临时替换与后验；它不是多文件原子事务，journal可能落后，异常时核实际目标/hash/备份而非删标记重放。

原生仍需240/320大字短屏L1/L5/L6与一个标准字scrollTap代表、375固定对照、滚动后材料→纸槽和后继恢复。自然休息不改时钟或预算；设备重载不称onResize。真机、家庭理解与用户视觉接受另列，六款完整目标继续开放。保护配置、两份无关WIP和历史；未push/合入/上传/发布。

## 17:15同步与240有限原生

分水最后场景已保存并正常退出至稳定首页后，重新preflight确认全部377项仍为旧d5且只有两项白名单差异，才apply source/dist road WXSS。road-readability-sync-r1.json为complete:true、220/157匹配、mismatches空；运行覆盖a889/input2100ba，Git基线仍69aba662，不当作运行产品版本。普通编译菜单/刷新动作已执行，但仅靠点击不声称编译完成。其后切240重载出现首页内容空白，Console可见SDK screenHeight null与routeDone webview缺失；未清日志、缓存或改设置。保存road native动作2/3后正常退出并按既有授权重拉工具，首页和准备流程恢复，启动simulator launch failed错误仍保留。未据此宣称根因解决。

road-readability-native-r1.json为本轮新日志，与water日志分开。1是编译动作后首页；4为重启后240×600/97%首页恢复，应用切大字后按钮为“切换标准字号”。5–8含导航/准备中间态，9才实际进入关内，10为稳定L1新提示。18是切换动作，19为稳定L5；21切换、22稳定L6。三个实际初始态提示均完整两行、浅纸色实底和深绿正文，地图首行和固定材料/动作可见；未将截图估计当Computed字号或触点测量。12选直路后13正式下中纸槽从空变上下相连，剩余1→0，滚动后材料→纸槽动作成立。11的标签“提示离开”过强，实际L1只上移少量、仍可见；20长地图滚到底提示仅剩后一行，支持随内容移动及固定dock未被带走，**不证明整条提示完全离屏**。没有缩格/改触点的源码差异，但原生48px测量尚未取得。

23切iPhone5 320×568/92%重载，AX含旧REST中间态，不证明保局恢复，也不能当320 active验证或真实onResize。24稳定HOME，25重新进入后26才稳定实际无局REST；27自然返回准备，28重新确认后29实际320大字L1活动。31/33为320大字L5/L6稳定活动；三个均实际fixed、不显示scrollTap提示，不能将“320短屏提示”写为已验。公式在available=504时264预算留下240，五行格刚好48；本轮没有新Computed504读数，不把这一条件推导作根实测。

36为375×667/92%标准L1稳定固定分支，没有scroll提示；只作相同分支视觉对照，未进行逐像素等同判定。39是240×600/97%标准L1实际scrollTap，整句两行，纸底/深绿字完整。41实际正常退出的稳定首页。新独立原生角色01a1914e-fa1d-7913-ac86-ccc76ed82a33继任分水阶段；主线加最多一活跃角色，分水/方案/代码角色均idle。交审冻结39动作/20选定原图，packet SHA d36b1a6241df589a8f56602d8aafc7885c4bde700c37f1163512cb1b3e42d758。仅hash匹配不视为看图，具体接受范围待审，当前不提供验收候选。同步journal SHA7372ee34a911783d092532ae12eee3cdefc3d34988d5fcce5ac107c95336a00e。320更短视口的scrollTap、提示完全离屏、原生Computed字号/触点、完成/坏图/后台/真机与家庭体验继续单列。

原生R1已返回并读全文：20图hash全匹配且全部实看，核当前运行两项WXSS为新hash，其余377项沿journal不冒称重扫；对240全文/普通流位移、材料→纸槽实际提交和320/375固定分支作有界认可，未发现可确认新增缺陷。报告Documents/Codex/2026-10-31/road-readability-native-review-20261031/outputs/road-readability-native-review-r1.md/json。字面全离屏与320scrollTap未闭合；原生角色建议按真实内容范围解释普通流，不为验收填空白或缩小视口，已交原方案角色同范围R2澄清，尚不擅自把未验记成通过。OBS-1、EVID-1及完整产品边界保留。

方案R2随后完成并读全文：显式同意将后续本补丁滚动判据改为“提示与任务、地图同普通流，按真实内容范围位移/裁切，不固定覆盖地图；余量不足时可保留部分提示”，仍要求初始全文/自然换行/地图首行/固定操作区可见，不增加空白或缩小视口。原提案SHA与旧R1保持；**原字面全离屏仍未实证，经R2修订不再作为该两声明修补的必须补齐项**，不追溯改成原字面通过。320×568三关实际fixed记录为固定对照，更短320scrollTap仍未验，不新增为当前微调前置。R2实看/核8图，报告原方案目录road-readability-concrete-review-r2.md/json。以上限定完成本次两颜色修补的方案/代码/已观察原生链，不扩大到六款完整候选或发布资格。
