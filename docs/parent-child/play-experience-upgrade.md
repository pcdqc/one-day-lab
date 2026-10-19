# 体验升级提案：动作、音乐与短挑战

2026-10-19；用户已回复“你来排版吧，重点是有趣好玩”，授权主线决定顺序并推进：先动作火车，再双客人厨房。动作实现2f759b99经独立Astra修复复评、PR #95合入main7951687；双客人厨房实现c5e9b56经独立Astra评审、PR #96合入main335be74，217项检查及17:20:27 SGT官方内部预览已交付。两批均未代表原生音频或家庭趣味通过。现继续motion-focus-design.md：收拢动作火车同屏操作，保留玩法和家庭自述直达；不是再增加游戏数量。现有布局/说明修正另见play-layout-polish.md，下文首批方案保留历史合同。

## 当前问题和目标

升级前动作火车c4仅三种动作、两次选择、固定ABAB图案和逐步提示，选择满两个即可由家人确认；缺少能改变作品、观察结果、再挑战的循环，也没有内置音乐。上述动作和音乐已在v58交付，厨房也已支持双客人两食物不同订单与第三档自愿改单；规律火车仍为单缺口，图字花园为五个固定图字。当前优先打磨已实现循环的操作、反馈和真实体验，不能用工程检查声称趣味已达标。

升级目标是让操作产生可见变化、可自主创作、可重复尝试，同时减少阅读负担。先完成动作火车完整循环，再升级厨房；保留成人内容维护和长期规模目标，但近期优先真实体验问题。

## 推荐首批：编动作 → 开火车 → 补一节 → 换人再编

1. 大人、孩子轮流选动作，默认两节，可自选增加第三节。点已有车厢可以替换，允许相同动作，不判创造对错。
2. 点“开火车”，按两轮共4/6拍高亮车厢、展示大动作图，配轻拍和原创短旋律。可暂停、重播或逐步看图；返回前台保持暂停，须主动重新播放。
3. 播完可选“补一节”：第一组始终完整，第二组遮住一节，从动作卡补回。选错可重试、看提示或跳过；屏幕补格有明确答案，现实动作由家庭自行确认。
4. 选择换人再编时，交换先选者，保留作品以便改一节；也能随时结束休息。所有玩法直接可选，无成绩解锁、排名、倒计时惩罚。

已有c3规律热身保留。三种手部动作沿用，可坐着做、换舒服的动作或只看图；不引入摄像、录音、动作识别或未经核验的发育/健康效果。

## 怎么玩与声音

提供“点动作 → 点播放 → 点空车厢”的三步图示及可重复演示。演示使用独立作品，约8–12秒，可立即退出；不替玩家答题、记录完成或发贴纸。每屏保留一句当前行动；静音仍有完整高亮、图示和反馈。

声音首次关闭，由用户点开；开关明确可见、偏好仅留本机。采用原创器乐短旋律和少量原创轻音，不使用热门歌曲、真人声音或外部音源。音频加载失败不阻断玩法。仅主动播放时发声；暂停、结束、换活动、休息、后台、卸载立即停止，过期回调不得重新启动音频。

新增音频总预算≤128 KiB，记录创作方法、作者/权利、字节数和哈希。实际构建继续受1.5 MiB硬预算约束。格式与API兼容在实施时按微信官方资料核验，不把模拟音频测试当双端播放证据。

## 接续厨房升级

把单盘单品改为两位客人、两种食物、不同图示订单。先选盘子再放食物，盘内可取回；送出时指出具体不匹配的盘子，保留当前作品供修改。后续可增加可视的食材够不够变化，避免仅增大数字或追加阅读题。图字花园的新玩法另按反馈细化，不擅自承诺配音/识字效果。

## 并行与验收

规则模块/专用测试、音频模块/原创素材可分文件并行；主线独占Page TS/WXML/WXSS、共享存储、构建/摘要覆盖和文档整合。先固定接口，不把同一页拆给多个代理相互追赶。全套检查及精确提交新会话评审通过后，按既有授权PR/CI合入和官方CLI内部预览。

验证2/3节所有合法组合、缺口答案、改作品/换人/重播，以及旧事件和音频回调隔离。覆盖静音、失败、重复播放、暂停、后台、休息、换活动和销毁；示范不得污染作品/贴纸。实际UI/听感需用户在开发者工具与手机确认；原UI STOP保持，自动检查不证明更有趣。

## 同类产品参考范围

- [Sago Mini Music Box官方玩法](https://sagomini.com/article/music-box-letter-to-parents/)：点击推进音符并改变场景，探索中有不同反馈。可借鉴“操作—声音—场景变化”的连接，不复制其资产或曲目。
- [Khan Academy Kids官方入门](https://khankids.zendesk.com/hc/en-us/articles/360006764812-Parent-and-Home-Account-Users-Getting-Started-and-creating-an-account-with-Khan-Academy-Kids)：主入口引导、可再次呼出的角色帮助、独立资料库及音乐活动。可借鉴引导和自主选择并存。
- [宝宝巴士官方互动产品目录](https://web.babybus.com/product/app)：本轮搜索结果可见互动应用、儿歌/故事等产品分类；正文请求超时，未实测其小程序或断言具体按钮/收费/离线规则。

以上主要是儿童App/互动产品参照，不冒充已逐个试玩微信同类小程序，不引用宣传语证明教育效果。本轮没有新增学习知识来源条目或研究本数。

## 实施合同补充（针对五项P2，待提交后独立复评）

本补充固定首批实现边界，不代表实施或评审已经通过。

### 阶段、轮流与作品

顶层仍用现有handoff/play/rest/done预算视图。c4内部使用edit、playing、paused、finished、challenge、challenge-result；演示另设独立覆盖层。只有edit可选动作/车厢/长度。目标长度默认2，可切3；未填满不能播放或生成补格。改长度保留仍在范围的车厢，新增为空；换人保留作品并交换下一轮先选者。

| 操作 | 合法前态 | 结果 |
| --- | --- | --- |
| 选/换动作、改2/3节、交换先选者 | edit | 新作品代次，清旧挑战；选取者按先选者、另一人、先选者交替 |
| 播放 | 填满的edit、finished | 从第1拍开始，完整作品快照重复两组，共4/6拍 |
| 暂停 | playing | 保留当前拍，立即停计时/声音；继续时重放当前拍的完整时段 |
| 继续 / 重播 | paused | 前者从当前拍，后者从第1拍；各开新播放代次 |
| 逐步看图 | edit填满、paused、finished | 一次前进一拍，首次为第1拍；末拍后显示走完，不自动继续 |
| 回去改一节 | paused、finished、challenge、challenge-result | edit，保留作品；终止旧播放，清旧挑战 |
| 补一节 | edit填满、paused、finished | 固定当前作品快照，缺口仅第二组；结束播放 |
| 选补格 / 提示 / 跳过 | challenge | 错选留当前挑战可重试；正确或跳过进入独立结果；提示只突出第一组对应位置 |
| 换人再编 | finished、challenge-result | edit，保留作品并交换先选者，清旧挑战 |

三种动作按ID唯一。AA/AAA合法；补格答案等于快照第一组同位置ID，选项去重，不把重复图案当多个不同答案。一次挑战缺口固定，重试/提示不重新生成。跟做时两位伙伴可以一起做或自行轮流，不以选取者序号判定现实动作。

c3保留为可跳过热身，motion首次交接提供直接“编动作”入口；c4内创作、图示播放、逐步、补格可自愿选，不以答对或现实自述解锁。结束/换活动随时可用。

每次作品/阶段变更以及隐藏、退出、休息，都更新页面交互token与播放epoch；WXML事件携带token，计时/音频回调捕获epoch、当前任务/可见性/阶段并校验。接受连续编辑动作时更新可见token，拒绝旧视图排队事件。播放只允许一个有限计时器，每900ms一拍，首拍立即显示，末拍保留完整间隔再结束；音频不驱动视觉进度。

### 预算、确认与结束

前台交接、编辑、播放、暂停观察、逐步、补格、结果和演示全部计入同一跨页活动预算；停音乐或暂停动画不暂停预算。沿用现有预算clock，每次事件与拍点先检查预算；后台结算最后前台时间。重复hide/unload不再结算或改写其他页面预算。耗尽时先使所有epoch/token失效、清计时/演示/音频，再进休息；后台跨完整休息期也不能复活旧作品的播放或旧确认。

屏幕补格状态独立存challengeStatus（未答/错/对/跳过），家庭自述独立于它。原correct仅由明确“我们试过了”确认设置，用于原家庭确认和next贴纸链；补格成功、跳过、演示结束均不得设置correct或发贴纸。仅看图/不确认可“结束，换个活动”，返回菜单不发本次合作贴纸，也不显示现实完成。更新c4原创内容及审核说明以描述可选2/3节和屏幕挑战；保留其单项offline家庭自述语义，经标准importLibrary导入，不改生成文件。

### 音频、示范与本机偏好

视觉有限时钟独立。声音默认关闭，只新增严格布尔soundEnabled偏好；缺失/非法/读失败均false，贯穿现有读写白名单、默认值和清除逻辑。写失败不阻断游戏，本次界面保留选择但不承诺下次恢复；不得输出存储或个人资料。

开声音只改变偏好，不自动发声；若在播放中开启，提示“下次点播放时有声音”，需主动重新播放。关闭立即停止音频。播放/重播/继续是新主动音频run；暂停/完成/改作品/换活动/隐藏/休息/销毁均停。原生音频中断时暂停视觉和伴奏，恢复后保持暂停；能力不可用或音频错误则仅静音降级并提示，视觉照常，旧加载/结束/错误回调不能停止或重启新run。失败run不按每拍自动重试，下次主动播放才可尝试新上下文。

演示允许在活跃c4中自愿打开：先暂停玩家播放，使用固定独立两节作品、独立有限计时和身份，跟随同一声音偏好。结束/关闭恢复原作品/挑战状态；若原为playing则回paused，其他阶段回原阶段，绝不自动续播。预算/后台/退出立即清演示；不写答案、家庭自述、贴纸。

### 并行文件与接口

- 规则：packages/family/motion.ts与tests/family-motion.test.ts；纯状态createMotion/reduceMotion及图案/选取者/挑战派生，不访问wx、存储、时钟或音频。事件包括pick/slot/length/play/pause/resume/replay/step/tick/challenge/answer/hint/skip/edit/swap；非法阶段/值返回原状态。父进程将具体类型合同发给实现者，固定后不交叉改Page。
- 音频：packages/family/motion-audio.ts与tests/family-motion-audio.test.ts；createMotionAudio接受createContext适配器和可选失败回调，暴露setEnabled/start(run)/beat(move,run)/stop/destroy。创建/播放/销毁异常全部安全降级，内部代次隔离旧回调，无全局自动播放。Page负责绑定wx与可见性/预算。
- 原创素材：miniprogram/src/assets/family-audio/内器乐旋律、三个轻音和rights.json，生成脚本scripts/generate-family-audio.mjs。程序化原创音符/合成，不模仿具体作品或真人；rights记录方法、作者归属说明、原始乐谱/生成器、文件大小/哈希。音频总字节≤128KiB，由脚本/检查对明确扩展名白名单计算；rights文件入实际构建体积。
- 主线：独占team TS/WXML/WXSS、family.ts偏好、canonical库导入、family-content.mjs摘要、family-review.mjs描述、生成器纳入摘要及共享文档整合。packages/family和assets已递归覆盖；生成脚本须显式加到manifest。逐一断言新增运行模块、全部音频、rights和生成器在manifest，单独改任一内容使摘要失效，不纳入敏感配置目录。

规则导出接口固定为：`MoveId='clap'|'wave'|'palms'`、`Actor='adult'|'child'`、`createMotion(leader:Actor='adult'):MotionState`、`reduceMotion(state:MotionState, action:MotionAction):MotionState`、`motionFrame(state)`和`motionActor(state,slot):Actor`。State含length(2|3)、固定该长度的moves数组（未选为null）、leader、slot、phase、cursor（未播为-1），以及challenge（null或{moves完整快照,gap组内位置,status:open/wrong/right/skipped,picked:MoveId|null,hint:boolean}）。Action按type区分：pick带move，slot带index，length带value，challenge带gap，answer带move，其余无载荷。非法阶段/载荷返回同一state引用。pick后slot转下一空位，填满则保留当前slot；play置cursor0，tick只在playing逐拍推进，末拍后转finished且保留末拍；resume重放paused的当前拍，replay从0；step从未播进入第0拍且paused，之后逐拍，末拍后再按一次转finished。edit/swap清cursor/challenge；swap并交换leader。Page另持交互token和播放epoch，不由纯模块管理wx生命周期。

音频导出`createMotionAudio({createContext,onFailure?})`；createContext返回仅需src/loop/volume/obeyMuteSwitch/autoplay及play/stop/destroy/onError的适配对象。setEnabled接严格boolean；start接安全整数run，beat(move,run)只接受当前run和合法move；stop幂等，destroy后全部操作无效。当前run最多一个旋律和一个轻音上下文；替换轻音先停止/销毁旧轻音，以实例身份和内部代次过滤旧错误。onError仅向Page报告当前run降级，不回调游戏推进。音乐和轻音资源路径分别为`/assets/family-audio/melody.wav`与`clap.wav/wave.wav/palms.wav`。音频能力、异常和静音开关的实际表现仍须官方资料及目标机验证。

演示固定为两次选取（各900ms）→四拍播放（3600ms）→展示缺格/选择（900ms）→结果（1800ms），共8100ms；有限帧/时钟，不反复循环。演示不调用玩家reduceMotion，不复用真实作品数组或challenge对象。

实施后验证全部9个两节/27个三节组合与所有第二组缺口，选取者/换人、暂停续当前拍/重播/逐步、编辑失效、旧点击/计时/音频回调、演示恢复；所有阶段预算临界hide及后台跨完整休息，重复卸载不影响别页；旧/脏存储、读写失败、关闭/异常静音继续；摘要覆盖、音频128KiB和真实1.5MiB。独立精确实现评审另行进行，真机/听感/家庭喜好/人签仍待实际证据。
