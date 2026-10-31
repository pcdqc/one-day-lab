# 分水站工作台材质深化：具体方案 V1

2026-10-31。待独立Astra具体方案审查，未实施产品。当前HEAD398015d，Water源码仍d5b898f8119e28f2fcd3ac4f8c0b562ac819fba0；运行覆盖a889fe661dc42ed6ba3bb88d3cce02453af7d68e。六款六关产品目标、用户视觉满意和家庭体验均未完成。

## 用户问题与本轮目标

用户认可拼路送伞稿、希望关内也有真实生活场景，反对模板卡片和AI拼装感。现有分水三只玻璃已校准，但细台沿与悬空数据之间缺少共同承托。本轮把现有台沿深化成低对比的连续木工作台，容器/当前量/容量/拖倒组成同一操作物；不新增泉口、窗口、管道或额外可倒水来源。只是既有共享工作台的材质增量，不宣称整个方向稿还原、问题根治或市场可用。

## 具体构图与实现合同

离线r5设计在artifacts/gamehouse-product-20261029/water-station-comps-r5；不是WXML/原生截图，600px仅选择的裁图画布，STHeiti为近似，按钮角/disabled/文字换行与实际CSS仍以原生为准。原方向图的非校准杯、微小按钮/多卡片均拒绝；r4窄纹理重复产生接缝，也拒绝入包。

三只杯、水量、刻度、保留线和ghost完全沿实际模型。容器等宽min(68,(width−48)/3−8)；身体capacity×12，实水amount×12；顶沿gw×31/144、底沿gw×28/144，三杯共底。52/60提示预算、padding0、margin8、flex居中、overflow-anchor:none不变。vessel-tap包含当前/容量/预览及底padding8，tap结束后仍gap8/高56拖柄。标题2+3词组、22/30；关数18/26；标准正文18/26、大字22/30；按钮≥48现有合同不变。

只改本款play.wxml/wxss、加入3张小JPEG；若模板已有期待须调整，只改既有page binding针对可见装饰与失效分支的断言，不复制CSS实现写测试。不改TS、事件、ID/token/回执、判定、计时、休息、预算、记录、模型、session、已有玻璃PNG、依赖和各控制布局。

- vessels条件类为`{{!numeric && !artError ? 'scene-material' : ''}}`，表达式真值必须实际可见模板检查，不能字符串恒真。
- 新增局部workbench-wall装饰image，绝对left/right/top/bottom为−8，z-index0、opacity.28、pointer-events:none、aria-hidden。仅盖vessels区域，不铺满page/quiet，不占布局空间。
- 复用现有bench-ledge及其top绑定：`(large ? 30 : 26)+8+vesselHeight+rimTop+rimBottom−8`完全不变；scene下left/right−8、bottom−8、height:auto。bench-surface绝对left/right/top0,bottom12；bench-edge绝对left/right/bottom0,height12。面与边均用独立绝对image宽高100%、mode=scaleToFill，pointer-events:none，并保留纯色#d5be97/#a68f6e。不用WXSS本地background-image URL，避免小程序本地背景资源限制。
- wall底色#dce5d8；surface/edge纯色回退。图片加载前/失败均只有装饰缺失，不改变点击、正文、玻璃和任何state；不绑异步回调，不复用artFailed去切换数字模式。
- scene下vessel-values加#f6f5eb底色，不加边框、padding、margin或高度；与当前原生offwhite拖柄区分，选择仍现有金色名称/内线。
- 数字或artError无scene、无新image和ledge，仍当前可玩回退；prepare/rest/unavailable/expired/tools不挂任何新材质。普通页面纵滚不改、不固定悬浮覆盖地图。表面随实际内容高度延伸，预览增加字段和页面长度仍是既有规则。

## 原创素材、体积与可复现性

新atlas-r1位于artifacts/gamehouse-product-20261029/water-scene-deepening-r1/atlas-r1，保存内置image_gen原始1536×1024源图、完整prompt、manifest。无参考IP/人物/可玩实体/文字，仅原创灰绿粉墙与浅梣木连续材料；权利/人工签收仍草稿，不作许可保证。矩形裁切、Lanczos缩放、JPEG74导出脚本prepare-water-material-r1.py，不安装或运行陌生代码。

wall crop[0,0,1536,510]→584×194 7076B；surface[0,514,1536,1024]→584×194 10578B；edge[0,950,1536,1024]→584×28亮度.78 1670B；总19324B。按整个装饰rect连续伸缩，不平铺、不改变标尺。实际包体需构建后实测，不能把设计导出大小当构建总增量；当前总包余量293313B，新增材质初估可容纳。

## 状态稿与验收

r5共39页78PNG：240/320大字、375标准的L1初始/预览、L4保留量拒绝、L5初始/反例/检查点/模型最终恢复路径、L6a完成/L6b最后预览；三尺寸数字/坏图，240选中/握住提示，240与375双曾完成历史对照和同几何无材质基线。输入51条真实模型session投影SHA aca9336fe7f7904daef131b97475bb7c5a88ddc61ba3d99e28097482b0a880a9。L5-checkpoint是5/0/3交0/0；L5-recovery是模型恢复路径走到最终完成4/0/0交1/3，不冒称刚回调检查点；L6-both-history为两个真实完成输入组成的配对fixture，不是单条原生记录。执行中/休息不增动画，装饰无新控制状态。

实施后先定向现有page binding，再npm run check与官方编译/包体清单；准确base/head净差异由新独立Astra代码会话审，两个关口后才受控白名单source/dist同步。保护两份project配置及其Git blob不读/hash/copy/write/stage、无全目录复制，无push/发布。

原生最小验收：375标准L5和240大字L1初始/选源/试倒/取消→后继合法确认；比共同杯底、标签/拖柄位置、材质边缘/接缝、文字对比/滚动与没有纹理抢水线。320大字看L4保留线/拒绝反馈及合法后继；L5/L6现有恢复/历史合同源未变可有据复用，不能称本头全复验。新材质损坏只模拟隔离编译/模板可见性，不动真实记录；若无实际原生坏纹理注入证据明确保留。实际图核对不能以Pillow稿或模板断言代替。

旧N1仍OPEN_PARTIAL_BEHAVIOR_RESOLVED：Computed overflow-anchor、握住中真实滚动/迟到事件和唯一根因未证；旧L4选择回HOME两次原因未证；真实resize、其它尺寸、物理设备、具名不同家庭/内容/适龄/权利签收均开放。本轮不得顺手改它们，出现回归先停同步/提供证据，不以材质掩盖功能问题。
