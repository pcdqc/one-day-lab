# 玩具分批摆放：三个不同条件

2026-10-20，基线main 857bd261d95f2f46959d76d6d3e7a6e67589e3ae（#127），分支codex/toy-materials。举串内部预览保留供真实试玩；本批只补成人线下家庭问题，不改儿童玩法。前批Astra只读覆盖审查排除已存在的背景电视k87、同伴各自材料k60及安全放取k03，建议采用“当前同时可取玩具”的环境变量；本批沿此范围核验，不能把多人够用再造一题。

## 精确研究输入与边界

候选artifacts/toy-selection-candidate.json，SHA f735ff10f54ae8e54eba3c45ee98073ec061db568206ab4e38c0dbc09f31955c；旧库SHA20d9181f1d0e9a413db280c9d866235d7a59de0c738a0a6e9426a5b05e51e4e6。候选在#127纯玩法变化前已整理，本批核对旧库逐字不变才复用，未再次生成/覆盖旧记录。追加仅k110、toy-select-fewer/keep/request三不同场景题、三个来源；全部旧对象/键序/数组序/AI核对保持。输入仍rev97/v60且新k110 needs-review，无具名真人签收。

Dauch等《The influence of the number of toys in the environment on toddlers’ play》，Infant Behavior and Development 50(2018)78–87，DOI10.1016/j.infbeh.2017.11.005。前批已成功读取JCFS公开PDF https://www.jcfs.org/sites/default/files/Influence-of-the-number-of-toys-in-the-environment-on-toddlers.pdf ，本机artifacts/toy-selection-source.pdf为376386bytes/SHA1792ef2471b656c70c954ffd2738a3b7549bf364b0cdf73d463659f12074d969，复用原件及物理1–10/印刷78–87完整图核记录；fresh独立来源审查须实际核完整十页（含表1、图1–2跨页图注、脚注/限制/参考表）。PubMed29190457仅身份交叉核对，不当第二项研究。2017在线/版权、2018卷期、PDF扫描元数据分别记录，不编造重印版。论文全文不计100本候选书的全文完成。

36名18–30个月便利样本、女孩/白人/中等社会经济家庭偏多；同幼儿反平衡4对16玩具/集合，分析各15分钟，材料集合不同，研究环境短时个体玩耍。结果只描述相应条件下接触/时长/玩法指标，不能推四件最优、少即更好、家庭长时效果或注意力训练；86页要求另检自然家庭/同伴/发展差异等。4/16不是零件数，不能据此拆正在搭的作品。原玩具清单、BDI/图表/原案例及所引其他研究不复制或冒充另读；不重试已有STOP背景电视资源。

另复用两份实际成功页面记录：ZERO TO THREE At Home Activity Guide（2020-03-16），artifacts/toy-selection-web-capture.json中实际正文82–144、采用92–104；Raising Children Network choosing-toys，artifacts/toy-selection-rcn-web-capture.json中全部可提取正文7–85、采用兴趣7–17、安全42–54及收放85。RCN可提取正文未显可核修订日，checkedAt只本次核对，不沿搜索日期冒充实读。ZTT“一周左右”不当固定周期；不采用无聊诊断/效益承诺、危险家用品活动或RCN有机材料/武器/购买等扩展。澳洲标准不作中国认证，公开阅读不等于转载翻译/改编许可，两机构建议不是两项独立实验。捕获完整正文只本机忽略留证，不入Git或产品。

## 三种决策与入口

k110“玩具不用一次全摆出来”：有很多玩具时可收起暂时不用的部分，同时按当前兴趣保留或取出需要的材料。适用成人陪24–30个月、愿意自由玩耍的幼儿，2–3岁仅导航。必须核材料年龄/完整性和具体危险，成人近旁；大件不等于安全，不强迫继续，不凭换物诊断注意力，不保证时长或发展收益。

1. 26个月，还在挑选且愿意一起选：一起留下现在想玩的部分、收好闲置，观察实际玩法；不定四件，不要求所有逐件试过。
2. 28个月，正在用车与大块拼搭材料搭停车桥：先保留现有安全且正在用的材料，不为凑四件拆玩法。不是另一个“多玩具”同义题。
3. 30个月，已收好一部分且明确请求取回一辆：成人协助再取用并调整，不设满七天/一进一出/再买的门槛。

后两项是按机构兴趣/孩子主导原则的保守编辑应用，不称论文直接验证、不当统一教养标准；场景/选项/反馈原创、非真实家庭记录。来源关联分别supports两实践指南、limits短时研究，保留完整范围和条件。

成人problem-paths.ts在toddler-language后追加显式toddler-toy-selection，标题“玩具要一次全摆出来吗”，只映射toy-select-fewer/keep/request且原40入口相对序保持，预期41入口114直达。不扩对照/推荐引擎或儿童界面。既有两Page回归扩三方法卡、具体建议/依据/原题往返，不新增镜像常量测试。

## 实施与验证

对本合同精确提交、上述候选和源SHA先fresh独立来源/方案审查；如发现须修复复评，之后父线单写权威导入和共享文件。只用family:import：首次实际保存needs-review（预计rev98/v61）→复读实际保存确认→仅新k110单独AI来源核对→再次标准导入（预计rev99/v61）。实际版本以导入结果为准，不手改revision/contentVersion/generated/pub；旧核对reset=[]。预期110知识208不同场景题112来源、100作品56节选0全文保持，AI核对不是不同具名真人签收。

两树各49旧件已按#127实物保存pre-toy-materials-build；旧toy-selection早期备份也保留，不拿旧App状态冒充新基线。定向回归、完整npm run check、family:packet/review、API/CLI变化报告逐字一致，纯内存重放实际两次import与已保存结果一致，旧对象/数组/核对保持。预计82输入、46产物，实际共享chunk随内容更名和引用更新，所有非JS/音频和玩法源码保持，1.5MiB预算。新固定未签收审核包，历史文档只前置增量，不用全局数字替换。

精确实现另fresh独立代码审查/必要修复复评，授权PR/双CI后同步主树并仅官方CLI open/preview交付新内容候选；无upload/release/自动化。新资料不作儿童趣味提升，60分不凭工程上调。原生/家庭/双端实际分享/不同具名真人精确来源权利适龄签收/平台和长期整体目标仍待。原UI/资源STOP保持，禁止浏览器/桌面/CUA/CDP/账号或替代通道；绝不直接读/哈希/复制/覆盖/提交project.config.json，所有历史分支/工作树和本机原件保留。
