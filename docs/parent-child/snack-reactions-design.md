# 点心编小动作：制作顺序成为兔子的表演

基线 main d7685266f504e372ee454601720092ff2c07bf17（#136），rev102/v62，111知识212不同场景题113来源、100作品56节选0全文。493/493及上一批独立审查/双CI有效。用户把“有趣、好玩”、排版及优先级交给父线判断；当前主观60分，不凭工程上调。本合同采用本轮Astra只读规划，选择一个完整复玩循环，不把更多资料或按钮当趣味交付。

## 可玩的结果

孩子放苹果—草莓—苹果做串，逐颗递到嘴边，每口分别得到苹果、草莓、苹果的小动作和对应短乐句。用原重做保留配料改做果泥，若先压草莓再压两苹果，杯/每勺/胡子仍保完整草莓—苹果—苹果花纹；每勺都演完整三拍，不能把混合物第几口说成某颗水果。再改压序或做法，就改变实际表演；相同水果相邻也各占一拍。全部配方同等成立，无对错、好坏口味、拒食、难受或教育/营养效果主张。

苹果动作为双耳并拢弹直、脸颊鼓圆、身体绘图内层轻压回弹；草莓为双耳向两侧展开轻摆、椭圆脸颊、身体内层轻微左右压缩。动作以明显轮廓区分，圈/籽纹继续非颜色区分。每拍320ms，整段320/640/960ms，明确增量替代此前点心单次不超过600ms范围。有限CSS不驱动消费、不锁操作、无新JS表演timer/animationend业务回调。最后实际消费的动作保静态末态，果泥花纹胡子和真实空杯/签保持；无末口大奖励。

真正taste提交后才开启一次声画。串/勺亲手已到嘴不再二次飞入；轻点替代入口用嘴边短接触影（当前水果/完整混合花纹），替代原长距离飞入/再次举勺。任时最多一份接触影和一段回应。反应只动独立耳朵关节、脸颊与身体绘图内层；固定mouth target、scene、串/首颗、勺头/液面以及原头眼手跟随的测量与行内transform不改。

## 状态及模块

原SnackShopState/reducer和snack-drag几何预期不改，不新增播放进度/收藏/持久化。新增packages/family/snack-reactions.ts，提供闭集a/s/aa/as/sa/ss/aaa/aas/asa/ass/saa/sas/ssa/sss的SnackPhraseKey；reactionForTaste(after)在served/finished且已有实际消费时返回foods/key/durationMs/finalPose/label，其余null；串用recipe[consumed-1]，泥用完整pressedIndices对应的食品。reactionPose(shop)纯派生未消费neutral、已有消费最后姿态；reactionSoundForPress(food)返回a或s。不得改变输入。所有实际消费入口共用同一派生。

Page只在reducer实际taste推进时构造本次cue，普通publish/onShow/render确认/预算tick不启动表演。动态cue复用现有单token；静态姿态由board派生。快速下一口替代旧声画；不等待演完，也不允许未render/旧事件多消费。dragStart先清动态回应/接触影（保cue key/token及静态末态）再沿原流程测量；不以publish破坏本次手势。原满勺、外放停放与归杯/取消、帮助拒绝半手势完整保留。

新增窄snack-audio.ts：createSnackAudio({createContext,onFailure})返回setEnabled/play(phrase,run)/stop/destroy。只接受上述14闭集、本地固定路径，无任意URL/队列/底乐/重试timer；身份先失效再stop/destroy，工厂/设置/注册/播放/清理异常及同步重入隔离。原motion-audio.ts及其它游戏保持。Page保soundRun/showRun/clearEpoch/optionEpoch和interruption守卫，每次有效动作最多一个effect，旧回调不能停新音或改作品。开关沿原本机偏好、默认关，开声不试音/补播，失败/中断保原诚实提示，下一次合法主动操作可重试。

## 原创音频与预算

新assets/snack-audio独立14个WAV和rights.json；scripts/generate-snack-audio.mjs用标准库确定性合成原创两种器乐动机，8kHz/16bit/单声道/320ms每拍，按实际顺序连接，相邻相同不去重。压制播该水果单拍，串吃播实际单颗，泥吃播完整压序。每段一个文件一次play，无真人声/外部录音/模仿歌曲或表演者。

14文件共34拍，预计174696bytes；新WAV上限192KiB、原family-audio四WAV/rights与旧128KiB合同逐字保留，合计不超过320KiB，全draft硬限1.5MiB不放宽。新build闭集白名单/预算、生成器纳入manifest，review追加新rights。新rights明确AI辅助创作、生成程序/参数/时长/摘要和不同具名人权利/实际听感/原生播放均pending；不沿用旧签收或宣称法律归属。实物包体与摘要以最终检查为准。

## 生命周期与呈现

重做同配料回editing，清压序/消费/胡子/反应；结束仅一处“换个顺序，会怎样？”邀请，不加完成计数/任务/新客人/奖励。保原可操作物件短提示与原重做按钮，不增玩法入口。三张自愿图卡在原串/泥末图补单颗一个动作/每勺完整顺序的图形，允许立即返回，不增文字规则表。新CSS限本页，保连续柜台、原scene测量范围与served几何、自然流扩高/64px工具和至少48px手势面；320/375宽/大字/读屏仍待原生。

帮助打开/切换/返回、后台、重做、休息、清除、准备撤销、卸载均取消旧动态/接触影/声音；后台恢复只保作品、消费、静态末态，不补演。减少动态关闭所有新动画，静态动作轮廓/完整花纹/剩余量仍准确。观察与帮助继续原唯一预算timer，无新时间口径。clear→prepare→freshPeer实际共享cache下，旧交互/测量/render/error/option/interruption先核身份，只失效旧页，不写fresh预算/导航或触碰fresh音频/满勺。

## 实施、验证与授权交付

先本精确合同fresh独立方案审查，无阻断后实施；精确实现另fresh独立审查，修复后涉及改动复评。可分文件：一名6.1 Sol独占新纯投影/窄音频/生成器/新assets及相应纯模块测试；父线独占Page三件、真实Page/cache测试、build/manifest/review和文档/Git。不得并行改共享文件，也不为并行造模块。检查实际二元1–3份配方及所有合法压序、重复拍、冻结输入；串a/s/a与同配料泥saa→重做asa真模板/四消费入口的声画/杯勺胡子一致；一份/相同三份、外放/取消/空勺不触发；反应中下一口/dragStart/help/hide/show/remake/rest/clear停止旧声画，旧/未来事件不复活；共享bundle/cache旧页清除后fresh满勺/音频及预算/导航不受旧回调影响。

新14WAV核格式/长度/幅度/确定性/摘要/闭集预算、原音频逐字不变；窄音频异常/同步重入/旧回调和单effect无timer；核CSS非几何节点及减少动态静态末态。保全部旧回归，仅随明确替代的新音/接触影更新预期，不删弱断言。规定npm run check、family:packet/review，核旧library/pub逐字、rev102/v62/统计保持、真实manifest/dist/1.5MiB与固定未签审核包。

两树本轮49旧件已备份，不覆盖旧冻结/日志/QR/候选/分支/工作树。AppID唯一WIP保持，禁止直接读/hash/copy/print/overwrite/commit project.config.json。检查/精确独立审查通过后依已有授权push/PR、精确head squash合入并核PR/main双CI；主树build/packet/review须与冻结一致，再用已授权官方CLI open/preview生成本批v62点心表演内部码。raw微信log/info/QR只主树，跨树白名单元数据，无upload/release/自动化。

原UI/资源STOP保持，不使用浏览器/桌面/替代API绕过。本批无网络/新权限/儿童资料，匿名离线。真实动作辨认、三拍可读性、声音舒适与声画同步、小屏/触感/家庭主动复玩、不同具名真人精确来源/素材/适龄签收、3养育者含祖辈/3个3–6岁家庭、双端/实际分享/平台和长期规模目标仍未完成；工程通过不证明好玩，不上调60分。
