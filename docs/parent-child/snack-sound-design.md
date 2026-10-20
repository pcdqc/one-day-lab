# 点心店短音反馈 · 实施合同

基线 main `b43cd251ed724ed0634e17e8a85ae6b2b5d6c722`（#132），rev99/v61，上一批488项检查与舀勺独立评审/双CI已有效，不重复无变化检查。Astra实际读取Page、共享MotionAudio和现有清除测试后收敛：仅给成功压水果与真正吃下一口配短音，避免处处蜂鸣。本批不是循环背景配乐，不据工程提高60分。

## 动作与不变项

| 实际提交的动作 | 原创短音 |
| --- | --- |
| press苹果，含最后一份 | wave.wav（0.36秒），与cafe同果音对应 |
| press草莓，含最后一份 | clap.wav（0.24秒） |
| taste：杯/串轻点、举串入口、舀勺入口 | palms.wav（0.30秒） |

判定取自已校验action及reducer实际变更，不从cue/结果phase/pressedIndices长度猜测。其余操作，包括add/remove/make/serve/remake、开关、move/query/装勺/外放/取消、帮助/导航/后台均不播放。

完全复用 `MotionAudio({backgroundMelody:false})` 和已有音频/权利记录，不修改共享模块/资产/生成器、业务规则/状态schema/存储字段/预算/配方/压序/胡子/手势/邀请/其他游戏/内容库。无新timer、队列、权限、网络、奖励或儿童资料，匿名离线和通用首页分享保持。

## 可见开关

- 使用游戏屋共用本机soundEnabled，默认关、严格布尔已有偏好沿用。正常play且无help显示“声音开/声音关”原生按钮及动态ARIA，至少48px触面；开关不试音。帮助/rest无本批音控，打开说明即停音。
- 标题独占一行，下方返回/右侧“怎么玩+声音”工具分组自然换行，不把四项挤在320px一行。按钮文字整体居中，新CSS限本页。短状态说明共用偏好与压/尝的音；保存失败诚实提示“本次声音设置已生效，下次可能需重新设置。”
- 独立soundAction沿visible→validSession→当前token+render+期望enabled值→clock→复核。过期控件不得先结算预算。使用data-enabled核当前布尔拒重复旧切换，无需新业务token。切换不publish、不轮snackToken；活动满勺即时关/开保持同一会话、几何、loaded、临时量/位置。clock发现到期则依原rest清手势，不绕预算。开后只有随后真正入口消费才可发新taste音。

## 生命周期和失败

- 仅合法动作成功后同步调用Page音效方法，不从publish/setData回调播放。每次主动音递增独立soundRun，start(run)→beat(move,run)；新音替代旧音，最多一个effect，无底乐/补播。末口也有一次音。
- lazy adapter和listener只为实际有声动作创建；onShow仅同步偏好，导航/恢复/开关不得创建原生context或play。音频run包含soundRun/showRun/clearEpoch/optionEpoch，不借用业务token作音频生命周期。
- stop先清active run、推进optionEpoch、摘本页listener引用，再native off/stop/destroy；同步旧回调已过期。每音注册捕获本run/show/clear的中断listener，旧listener不能停下一音。可选API缺失不阻玩法；注册异常本次静音。
- publish统一停旧音；成功press/taste在publish后主动播放。dragStart停前一尾音，未吃的手势无声。hide/show、help、remake/rest/invalidate/exit/unload均停止，unload销毁adapter；关闭help/失败退出恢复不续播。自然结束context可有界保留到下次清理，不为销毁增timer。
- error/option fail/interruption入口先核clearEpoch/playReady，失效仅旧页局部invalidate，不能clock/childBudget/patchState/navigation；之后才核自身run/show/option。旧页不能抢freshPeer预算、声音或满勺。
- 每run最多一次setInnerAudioOption({obeyMuteSwitch:true})，context本身也obeyMuteSwitch。同步option失败后复核身份再调用工厂；工厂前后复核，重入hide/clear/新动作时旧结果由原adapter销毁不play。原生create/属性/onError/play/stop/destroy异常不逃出handler，不回滚已提交作品。
- 失败/中断只停音并提示继续看图，不消费/重做、不改drag/预算/偏好；下一次合法主动动作可重试。失败不是永久自动关偏好。

## 验证及交付

父线独占Page三件、共享Page/实际bundle测试、审核脚本、文档和Git；本批无可独立实现模块，不为并行造任务。先精确合同fresh独立方案评审，再实现；fresh独立精确实现评审、发现修复后复评。

- 真实模板按钮→handler：默认/已有偏好、保存失败、两果压序/最后一下、四种taste入口；非法/重复/旧token/未来render/空勺/外放/取消/move/query零发声。
- 开关/onShow/导航恢复零context/play；连续主动操作最多一个活effect、无新增timer；满勺切换保持作品和_drag，重复旧enabled控件拒绝。默认静音的全部旧点心断言继续保留。
- 同步/异步option fail、工厂/onError/play异常、stop/destroy重入旧回调、旧中断/错误不影响新run；hide/help/remake/rest/unload清理。
- 扩现有实际共享cache harness：audio error/option fail/interruption分别为clear后的首旧入口，覆盖未重新准备及clear→prepare→freshPeer，证明零预算写/导航、freshPeer作品/手势/音频不变；不另造隔离假包。共享音频旧测试保持。
- 检查320/375宽工具组自然换行、最小48px触面；源码计算不作原生排版证据。静音、手机系统静音开关、中断和真实听感/家人愿意继续玩仍待验。
- 修改后运行规定npm run check、packet/review，核实际manifest/依赖映射与1.5MiB预算。预期82输入，4项变化（Page三件、审核脚本）；只点心三产物变化必须按实际核，不能先宣称。库pub rev99/v61、资产和其他游戏保持摘要，审核包仍未签收。
- 两树49旧件已保存核对，保留全部历史/分支/工作树；AppID配置禁止直接读/hash/copy/print/overwrite/commit。检查/精确独立评审无阻断后按既有授权PR/双CI/合入、主树同冻结构建与官方CLI open/preview；raw微信日志/info及QR仅主树，跨树白名单元数据。无upload/release/自动化，UI/来源STOP不解除。

本合同只替代旧点心合同的本页无声范围，其余舀勺/圈籽纹/手势与匿名离线/预算保持。不同具名真人精确来源/权利/适龄签收、三养育者含祖辈及三个3–6岁家庭、双端/实际分享/平台和长期整体目标均未完成；本机短音偏好不代表真人权利审核通过。
