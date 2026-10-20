# 升、毫升与实际水量：一个知识、四种判断

基线main 5886e933693f3799a45c1a95232a17c0cb290205（#134），rev99/v61，儿童柜台预览保持。Astra /root/capacity_content_plan已只读110条claim、现有k16/k40/k102/k106/k107、入口与导入契约，建议补L/mL关系及最大容量/实际量的缺口；四题排序、信息不足、求缺口、固定份量分组仍只计一条知识。本批不改儿童玩法，不把家长资料当趣味提升。

## 精确候选及来源

候选artifacts/capacity-units-v62-candidate.json，SHA 4464800e5a84fb5f27d143e24c4b2974ae23562776af2e55f22902f4aa9b3940；旧库SHA cac117da80fbcc94aa75437a43812f85c7915e8378eb5fd4cb5147858df982e3。输入仍rev99/v61，新增k111 needs-review、四场景/题edited，整库draft；没有真人签收。只追加一个来源capacity-litre-nist、一知识和四不同情境/题，全部旧对象/键序/相对顺序/核对保持。

正式新来源仅NIST Office of Weights and Measures公开页 https://www.nist.gov/pml/owm/si-units-volume 。父线2026-10-20实际读取可提取正文192–329，采用206–219的L/mL写法与1000mL=1L、278–283中的capacity最大可容纳量；只作事实原创转述，算例由明示条件算术推出。页脚Created 2011-08-01/Updated 2026-03-02不是教学研究日期。原工具成功正文留本机artifacts/capacity-nist-web-capture.json（SHA a449a3a61425043be1f6569e4985ee316642992ff962d93d898d23fb78a565c8），fresh独立审查须实读原捕获采用段并核SHA，不能把搜索结果或标题当正文。正文245可能缺体积指数，不采用；图片/立方体例/身体与健康数量/下游链接/美国产品净含量法规均不采用，不复制图表/照片/原活动，不把公开阅读当转载/翻译/改编许可。

NCETM旧Measurement with Reasoning PDF（artifacts/time-source.pdf，359373bytes/SHA c9219dece10f0de97a0c0f7b00d2c72cb7cfddcc8409a7451f52d510e5f2196b）物理1/2/3/8页已图核，仅作为本批设计线索：容量比较、加减、换算。不是新正式支持，旧time-sixty-ncetm及k106/k107不改，不把英国Year1–6映射中国年龄常模、不增加书目阅读完成。来源范围记录capacity-source-reading.json；无STOP重试，原完整正文只本机忽略留证，不入Git/产品。

## 内容与直接入口

k111“读水量，先看含义再统一单位”：1升（L）等于1000毫升（mL）；最大能装与当前实际装入不同。实际量已知才统一单位比较、求缺口或按每份实际量分组；只给最大容量则不猜实际量。NIST只支持单位事实与术语，区分及算例是逻辑/算术应用；年龄、讨论方法均编辑安排，无本题教学效果验证。

导航primary（6–9）中供已认识升毫升、会1000以内加减并理解固定份量分组的8–9岁纸面亲子讨论。容器/数字都是虚构精确图卡，不涉及量具误差，不要求倒水/饮水/配方或提交家庭资料。允许口述、画图、求助、暂停，不诊断能力、不保证效果；所有情境显著非真实家庭记录/日程。

| runtimeId（q-/scene-同后缀） | 不同判断点 | 原创题设及建议答案 |
| --- | --- | --- |
| capacity-actual-compare | 两个实际量的比较 | 甲实际1L、乙实际850mL；统一后甲多150mL，不能比裸数字。 |
| capacity-maximum-unknown | 判断条件是否足够 | 甲最大容量1L、乙最大容量700mL，无液面/已装量；不能确定当前谁更多，明确不是商品净含量标签。 |
| capacity-target-gap | 求新增量，不是已有/目标量 | 实际350mL补到实际1L，卡注明可装下且无损耗；还差650mL。 |
| capacity-equal-cups | 固定份量求份数 | 实际1L、每杯实际恰好装200mL、无损耗且全部分完；5杯。“每杯装量”不得退回含糊的杯最大容量。 |

新增唯一primary-capacity入口“升和毫升，水量该怎么看”，放primary-calendar后，依上表四ID直达方法卡；旧41入口对象及相对顺序保持。预期42入口/118直达题、primary由7到8；不造推荐或新对照引擎。k40非标准长度、k16数量表示、k102配比、k106时间60进位、k107周长面积均不覆盖此单位/语义，不拆近义知识。

## 实施与验证

先精确合同及候选fresh独立来源/方案审查，发现修复后复评。父线单写权威库：标准family:import首次保存needs-review（预计rev100/v62）→实际复读保存与源段→只核新k111的AI来源字段→再次标准导入（预计rev101/v62）；实际revision/contentVersion由导入器计算，不手定版本或生成文件。预期111知识212不同场景题113来源，100作品56节选0全文不变，旧核对reset=[]；AI核对不是不同具名真人签收。

复用既有两Page回归扩入口/primary数量/四道方法卡、题干边界/本题具体建议/答案反馈/依据往返，旧搜索/年龄隔离/收藏/预算全部保留，不堆镜像常量测试。实际两次importLibrary纯内存重放应逐字等于两次实物保存，API/CLI变化报告逐字一致、旧对象/键数组序/核对保持、投影与生成pub一致。

运行受影响定向检查和规定npm run check、family:packet/review，实核manifest/依赖映射/1.5MiB预算。预期82输入、46产物；内容共享chunk随真实新hash更名、引用JS会变，全部非JS/音频及儿童玩法源码保持，不能承诺儿童JS产物逐字不变。新固定未签收审核包；历史文档只前置增量并可逆证明原字节，不全局替换统计。

两树pre-capacity-units-v62-build各49件已按#134实物保存，旧pre-capacity-units-build保留不冒充新基线。完成后对精确实现fresh独立代码审查/必要修复复评，授权PR/双CI合入，主树构建与冻结一致，官方CLI open/preview交付内容候选。raw微信日志/info/QR只主树、跨树仅白名单元数据；无upload/release/自动化。

AppID及全部历史分支/工作树保留，禁止直接读/hash/copy/overwrite/commit project.config.json；UI/资源STOP保持，无浏览器/桌面/CUA/CDP/账号或替代路由。真实小屏/家长理解/家庭/双端实际分享、不同具名真人精确来源/权利/适龄签收、平台及长期整体目标仍未完成；不凭本批提升60分。
