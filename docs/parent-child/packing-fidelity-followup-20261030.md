# 收纳B：设计稿与原生画面差距及背景适配提案

2026-10-30。**背景适配3afd146已获独立方案、代码及本轮原生限定接受，完成受控同步；240/320/375第六关覆盖和真实坏图回退闭环有证据。完整矩阵与用户接受仍未通过。** 当前干净运行产品为3afd146fe9cceb1293632e45df7233a2850ef0d5，已恢复240×600/97%与大字22。本轮继续核实收纳视觉还原，不把出稿或比对当最终完成。

## 对照范围

`artifacts/gamehouse-product-20261029/packing-fidelity-r1/l6-initial-side-by-side.png`将冻结V2目标中240大字列和d685原生L6初始A分别裁切，并仅按宽度等比归一。源、坐标、hash、脚本及边界记在该目录manifest.json和packing-fidelity-study-r1.py；原图保持原样。目标来自v2-l6-open.png，原生来自独立r3核过的secondary-align-l6-initial-240-large.png/S41。目标选择垫，原生没有选择；因此本对照仅判断正式板、物件与场景关系，不比较选择/动作区，不拿另一状态代替完整同状态验收。

图中可直接看见六件正式照片、底部真名、4×3刚性套托和正面全宽箱口都保留了目标关系；不能因此称整页一比一。目标根536px，原生截图裁切按宽度推导约532px，本轮没有新测根；页底动作和其他视口不在这张图内。字体栅格化也来自不同环境。

| 区域 | 实际差异与证据 | 处理边界 |
| --- | --- | --- |
| 物件/箱体 | 当前图中照片、占格及物件相对位置与目标一致；窄板模型投影216×162、四列54px。框与动态物件分离，无旧Canvas色块遮住照片 | 作为该正式状态视觉关系的证据；不转授图片失败/其他状态或用户认可 |
| 任务层级 | 目标大字任务标题继承22px，当前WXSS保留26px/34px的既有标题层级；当前任务牌及其下主体比目标稍靠下 | 是真实制作差异，尚无用户接受结论；不为贴图相似擅自缩正文或触点，也不先称必要的平台差异 |
| 箱口牌 | 目标牌近容器全宽，当前max-content按文字收缩；文字完整、出口几何不变 | 非本提案修改项；不是凭局部图宣布交互通过 |
| 背景下缘 | 原生箱体下部及之后转成平面底色；目标继续窗光/桌纹。当前image采用widthFix，240宽时源750×1206推得高385.92，根532余146.08px落在#ead1a7底色上 | 是当前已观察的视觉差距，不是已证明功能缺陷；下面准备独立可审查的最小适配提案 |

## 背景适配提案：一个image按根比例覆盖

维持同一张原始background.jpg和当前已有view条件；只提议把mode由widthFix改为aspectFill，并给该绝对image明确height:100%。父根已有height:100vh、overflow:hidden，原width:100%、z-index0、pointer-events:none不改。没有新增图片、代码测量、JS状态或回调，也不把本地JPEG放回WXSS url。

`packing-background-fit-study-r1.py`只使用当前原图做等比缩放/矩形裁切，输出background-fit-comparison-240.png及三个尺寸的推导清单。左为当前显示策略，中为提议aspectFill，右为旧HTML参考的重复背景；它们是背景适配示意，**没有运行浏览器或原生，不是新产品截图**。375×603、320×504、240×532仅为比较输入，没有新增当前视口实测。375比例保持相同；320主要裁去约11px竖向；240以根高覆盖，需裁掉左右合计约91px，不能冒充内容无裁切。

选择aspectFill的理由是保留单一光向，补齐窄屏背景覆盖，不复制窗光/叶影为第二段。没有活动物件或文字被裁；是否还保留足够“窗边”环境，以及小屏文字背板/对比、实际image铺满与alpha边界，必须以同状态原生图和用户反馈判断。若裁掉环境使场景反而更差，保留旧版并重新出稿；不能只凭覆盖面积或内部评分决定通过。

PB-B-CODE-01（本地WXSS背景图不可加载）不重开：提案仍使用可卸载的image。prepare/rest/pending/panel/native/room-error不挂载背景的wx:if、asset/Page/epoch binderror准入与其后可玩路径均保持。图片失败继续落到底色，不生成等待锁，不改模型、命中、record、预算、计时或生命周期。主包及资源字节增量为0，最终代码/构建字节仍需实测，不能将源图未变替代工程验证。

平衡具体稿角色完成idle后，另建收纳背景方案角色01a18ac7-f257-78b0-b1b2-49d4833fe735，给APPROVE_PROPOSAL_SCOPED；完整报告在/Users/johnsig/Documents/Codex/2026-10-30/packing-background-proposal-review-20261030/outputs/packing-background-proposal-review-r1.json。它实际看两张指定图，并核清单/脚本/必要源码；确认没有方案阻断，但240裁切后的窗边辨识度必须由真实界面判断，且测试原widthFix期待必须同步。没有把静态适配推导当原生通过。

实施3afd146fe9cceb1293632e45df7233a2850ef0d5只含上述WXML/WXSS两处及既有测试模式期待一处，base9f4d400709fca0578e13d87b2d846ea6da36c881。npm run check为1371/1371，WCC/WCSC各fresh1、复用16/17、均退出0。input683b0bec1a6446078c2e5b9c3aa12d53e31785afd88eabf6a4188db47fb9c331，216输入/153产物；总3,837,852B，比旧增14B、余356,452B，主包1,444,708B不变。证据render-repair-check/build/verification-r4。独立代码角色已限定通过，受控同步完成，详见下方真实后验；旧结论不自动转授。

## 原生证据与下一步

用户已处理挂起权限并明确要求重启开发工具。CUA发现工具未运行，按已观察安装路径拉起后，旧d685入口/prepare/选垫/试摆/确认恢复响应；实际占四格、垫箱内及“已放好”回执已记录。Console留有工具启动失败记录，根因未定；没有清日志/缓存/预算或伪造修复。随后自然休息，原生检查器实际根240×532、大字22、展开根子项仅header与scroll，无room image。packing-relaunch-native-r1.json绑定旧版清单；不可当新头aspectFill的活跃态或失败回调证据。后续375/320/240、error/后台/resize/真机/家庭签收继续开放。

代码角色01a18acf-1544-75f1-9aa0-7624f76717da已给APPROVE_SCOPED，无确认缺陷，报告在其自身outputs/packing-background-code-review-r1.json。它核了精确三行差异及必要失败/生命周期合同，不转授原生。随后sync-background-fit.mjs完成显式4项source/dist白名单预检、全部备份、逐项替换及全216/153后验，mismatches[]；background-fit-sync-r1.json绑定head与输入，不访问配置。

新头240大字实际根及背景240×532，320大字320×504，375标准375×603，mode均aspectFill；这是原生检查器内容框，不冒充API可用高/安全区。三尺寸第六关初始A及显式滚动后材料/操作区均保存原图，240另有非法书预览保正式板的画面。同状态前后原生对照packing-background-native-comparison-r1/l6-before-after-240-large.png用相同466×1032裁框、不缩放，实际消除箱体下缘平面底色带；窗光与连续桌纹可见，仍非用户视觉接受。375选关曾被自然休息打断，结束后显式滚动到可见按钮再选择/确认，补齐顶部/底部像素；首个离屏激活未成功，不记首次激活通过。

真实坏图独立r2以8个运行素材副本（背景、书、框、底纹的source/dist）替成不可解码字节，普通编译后实际L1回退为可读格位，选书→合法试摆→确认→撤销成功；root展开后无room image，书名与桌面状态可读。不是直接调用artError，也不宣称逐个失败flag/native迟到事件均已实测。packing-art-fault-fixture-r2.json记全部8项恢复，216/153后验无差异；源码/模型/预算未改。故障动作与干净版分日志。旧r1入口失败不计成功，不能重放注入。

新独立原生角色01a18aff-4c8e-7f21-9e9b-6c1cd4332028接替旧长原生角色，入口packing-background-native-review-packet-r1.json冻结47条干净动作快照及20项hash；坏图18动作另列。375段旧helper元数据错误保留originalEnvironment并按实际AX设备/字号切换校正；动作30–34无环境字段，由两侧320实际状态限定，不凭文件名认定通过。真实onResize、后台与后继输入、prepare/pending/panel/native全矩阵、物理设备、家庭和具名签收仍开放。设备重载、顶栏调试模式开关及底栏手机形控件均未记作后台/resize成功。

独立复核指出故障日志environment的“根待测”及packet同义说明已过时：action13确实记录选中pb根240×532。另存packing-background-native-metadata-erratum-r1.json明确更正、保留全部冻结原件和hash；仍非API高/安全区，也没有失败背景image尺寸可测。

packing-background-native-review-packet-r2.json另冻77条动作及7项hash：补375标准L6上下屏、点按格位图的无装饰画面、返回箱体后实际选中书，以及资源与原设置恢复后的240大字L1干净原图。格位图是实际像素证据，本增量未展开root检查。手机形控件仍无可观察后台转换，不称onHide；设备菜单只读检查后取消，没有清理/删除或改其他设置。独立角色只复核新增范围，r1原件不改。

独立原生r1/r2现均完成idle，报告在/Users/johnsig/Documents/Codex/2026-10-30/packing-background-native-review-20261030/outputs/packing-background-native-review-r1.md/json与r2.md/json。r1亲看240/320及故障链路，独立核全运行216/153匹配、8份当前故障素材及备份恢复；r2亲看375两图/格位图返回选书/恢复240画面，7项hash匹配且77动作前47与r1一致。确认产品finding为0；375像素缺口限定关闭、E1由勘误更正。r2明确65的environment是动作前standard而后态已large，69的open标签仍首页不可算进入，72–76才成立。不转授未覆盖native提交/撤销、完整矩阵、后台/resize、真机或真人签收，不构成新验收候选。
