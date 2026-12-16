// Unified offline Knowledge Graph & Idiom Movable-Type Press Engine.
// 48 organically interconnected cards across 4 thematic halls:
// idiom (32) + science (8) + culture (5) + emotion (3).
// Strictly anonymous, offline-first, and zero tracking.

export type KnowledgeHall = 'idiom' | 'science' | 'culture' | 'emotion';

export type RelatedLink = {
  id: string;
  reason: string;
};

export type CardQuiz = {
  question: string;
  options: readonly [string, string];
  answerIndex: 0 | 1;
  praise: string;
  gentleHint: string;
};

export type KnowledgeCard = {
  id: string;
  hall: KnowledgeHall;
  subtag: string;
  title: string;
  pinyin?: string;
  hook: string;
  memoryLine: string;
  story: string;
  example: string;
  /** Optional 4-char movable-type press challenge (present on all idiom cards). */
  chars?: readonly [string, string, string, string];
  distractors?: readonly [string, string, string, string];
  /** Optional 10-second parent-child interactive mini-quiz (present on all science/culture/emotion cards). */
  quiz?: CardQuiz;
  /** Optional radio sky tag ('sun' | 'cloud' | 'rain' | 'wind') for Mood Radio cross-links. */
  radioSky?: 'sun' | 'cloud' | 'rain' | 'wind';
  related: readonly RelatedLink[];
};

export type HallMeta = {
  id: KnowledgeHall;
  name: string;
  shortName: string;
  desc: string;
  tone: string;
};

export const KNOWLEDGE_HALLS: readonly HallMeta[] = [
  { id: 'idiom', name: '成语汉字馆', shortName: '成语汉字', desc: '挑木活字盖朱红印，记住典故与用法', tone: 'coral' },
  { id: 'science', name: '自然科学馆', shortName: '自然科学', desc: '从云雨光影到动物奥秘，发现生活原理', tone: 'sky' },
  { id: 'culture', name: '历史民俗馆', shortName: '历史民俗', desc: '节气、活字与古人智慧，连接传统文化', tone: 'honey' },
  { id: 'emotion', name: '情绪沟通馆', shortName: '情绪沟通', desc: '给心情起名字，联动心情小电台倾听彼此', tone: 'sage' },
];

export const IDIOM_THEMES = ['全部主题', '自然天气', '动物智慧', '光影物理', '生活哲理'] as const;
export type IdiomTheme = typeof IDIOM_THEMES[number];

export const KNOWLEDGE_CARDS: readonly KnowledgeCard[] = [
  // ===================== 1. 成语汉字馆 · 自然天气 (8) =====================
  {
    id: 'idiom-wei-yu-chou-mou',
    hall: 'idiom',
    subtag: '自然天气',
    title: '未雨绸缪',
    pinyin: 'wèi yǔ chóu móu',
    hook: '看到窗外起乌云，趁天还没下雨先把门窗修好、把雨伞放进书包——',
    memoryLine: '天还没下雨先修窝，提前做好准备最安心！',
    story: '出自《诗经》，小鸟趁着大晴天衔来桑树皮，把鸟窝缠绕修补得牢牢的，等到真的刮风下雨，窝里依然暖和干燥。',
    example: '出门前先看天气预报、装好小雨衣，这就是未雨绸缪。',
    chars: ['未', '雨', '绸', '缪'],
    distractors: ['云', '晴', '补', '备'],
    radioSky: 'rain',
    related: [
      { id: 'sci-cloud-to-rain', reason: '下雨前云里发生了什么科学变化？' },
      { id: 'cul-guyu', reason: '古人顺应春雨耕种的节气智慧' },
      { id: 'idiom-he-feng-xi-yu', reason: '同属天气成语，感受温柔的春雨' },
    ],
  },
  {
    id: 'idiom-he-feng-xi-yu',
    hall: 'idiom',
    subtag: '自然天气',
    title: '和风细雨',
    pinyin: 'hé fēng xì yǔ',
    hook: '春日微风轻轻拂面、毛毛春雨滋润大地，常形容说话温柔不发火——',
    memoryLine: '轻柔的春风配毛毛细雨，也像温柔商量的语气！',
    story: '原本描绘春天温和的风与细密的雨，润物细无声；后来常用来比喻沟通时心平气和、慢慢商量，不急不躁。',
    example: '遇到意见不同时，用和风细雨的方式讲出来，彼此更容易听进去。',
    chars: ['和', '风', '细', '雨'],
    distractors: ['轻', '云', '小', '声'],
    radioSky: 'wind',
    related: [
      { id: 'sci-how-wind-blows', reason: '探索风究竟是怎么吹起来的' },
      { id: 'emo-listen-first', reason: '温柔沟通的第一步：先接住感受' },
      { id: 'idiom-wei-yu-chou-mou', reason: '再看一个关于雨的成语' },
    ],
  },
  {
    id: 'idiom-bo-yun-jian-ri',
    hall: 'idiom',
    subtag: '自然天气',
    title: '拨云见日',
    pinyin: 'bō yún jiàn rì',
    hook: '把厚厚的乌云轻轻推开，重新看到明亮的太阳，比喻解开疑惑豁然开朗——',
    memoryLine: '推开挡路的云朵看见太阳，心里一下子明朗啦！',
    story: '古人把遮住眼睛的困惑比作厚云，把清楚明白的真相与好心情比作温暖的阳光，拨开云雾便重见天日。',
    example: '把刚才的小误会说开以后，两个人心里都像拨云见日一样轻松。',
    chars: ['拨', '云', '见', '日'],
    distractors: ['推', '雾', '看', '晴'],
    radioSky: 'cloud',
    related: [
      { id: 'sci-rainbow-colors', reason: '云散雨停时，为什么常出现七色彩虹？' },
      { id: 'emo-weather-name', reason: '给心里半晴半阴的“多云”起个名字' },
      { id: 'idiom-qing-kong-wan-li', reason: '云全部散开后，就是晴空万里' },
    ],
  },
  {
    id: 'idiom-qing-kong-wan-li',
    hall: 'idiom',
    subtag: '自然天气',
    title: '晴空万里',
    pinyin: 'qíng kōng wàn lǐ',
    hook: '蓝天澄澈透亮，一眼望到遥远天边连一朵乌云也没有——',
    memoryLine: '一眼望到天边都是大晴天，心情也跟着敞亮！',
    story: '“万里”用来夸张天空的辽阔无边，形容天气格外晴朗清爽，也常让人联想到明亮舒畅的好心情。',
    example: '周末晴空万里，很适合和家人一起到公园观察大树和影子。',
    chars: ['晴', '空', '万', '里'],
    distractors: ['天', '蓝', '千', '明'],
    radioSky: 'sun',
    related: [
      { id: 'sci-shadow-length', reason: '大晴天出门，看看太阳和影子的秘密' },
      { id: 'emo-weather-name', reason: '心情小电台里的“晴天频道”' },
      { id: 'idiom-bo-yun-jian-ri', reason: '从多云走向放晴的成语' },
    ],
  },
  {
    id: 'idiom-chun-nuan-hua-kai',
    hall: 'idiom',
    subtag: '自然天气',
    title: '春暖花开',
    pinyin: 'chūn nuǎn huā kāi',
    hook: '冬天过去，气温慢慢升高，枝头和草地上的花朵一朵朵绽放——',
    memoryLine: '春天暖和了，花儿自然一齐绽放！',
    story: '描绘春日回暖、万物复苏的生机景象，也常用来祝愿好时光到来、事情朝温暖的方向发展。',
    example: '等春暖花开的时候，我们一起去河边认认新发芽的小草。',
    chars: ['春', '暖', '花', '开'],
    distractors: ['冬', '热', '草', '香'],
    related: [
      { id: 'cul-guyu', reason: '春天最后一个节气：谷雨' },
      { id: 'sci-ice-floats', reason: '为什么冬天结冰时水底的小鱼还能过冬？' },
      { id: 'idiom-yi-ye-zhi-qiu', reason: '对比秋天的自然观察成语' },
    ],
  },
  {
    id: 'idiom-yi-ye-zhi-qiu',
    hall: 'idiom',
    subtag: '自然天气',
    title: '一叶知秋',
    pinyin: 'yī yè zhī qiū',
    hook: '树梢飘落第一片泛黄的梧桐，细心观察便猜到凉爽换季要来了——',
    memoryLine: '一片落叶就能报信，细心观察小线索见微知著！',
    story: '出自《淮南子》，古人观察到梧桐树最先感知凉意并落叶，于是用“见一叶落而知岁之将暮”形容从细小征兆发现大变化。',
    example: '看到蚂蚁忙着搬家、风变凉了，小朋友就能像一叶知秋一样发现天气变化。',
    chars: ['一', '叶', '知', '秋'],
    distractors: ['落', '草', '见', '冬'],
    related: [
      { id: 'sci-how-wind-blows', reason: '秋风为什么常常从北方吹来？' },
      { id: 'idiom-chun-nuan-hua-kai', reason: '从春天到秋天的季节变化' },
      { id: 'idiom-xun-gen-jiu-di', reason: '顺着小线索继续追问原因' },
    ],
  },
  {
    id: 'idiom-feng-he-ri-li',
    hall: 'idiom',
    subtag: '自然天气',
    title: '风和日丽',
    pinyin: 'fēng hé rì lì',
    hook: '微风暖洋洋地吹着，太阳照得亮堂堂，最适合外出散步和野餐——',
    memoryLine: '微风温柔、阳光明媚，正好出门晒太阳！',
    story: '“和”指温和不刺骨，“丽”指明媚柔和。古诗文常用来写春秋两季最舒服的好天气。',
    example: '今天风和日丽，我们去院子里试试看不同时间的影子有多长吧。',
    chars: ['风', '和', '日', '丽'],
    distractors: ['云', '暖', '阳', '美'],
    related: [
      { id: 'sci-how-wind-blows', reason: '为什么有时风很温柔，有时风很大？' },
      { id: 'idiom-qing-kong-wan-li', reason: '同样形容大晴天的好词' },
      { id: 'cul-sundial', reason: '风和日丽时最适合看日晷测时间' },
    ],
  },
  {
    id: 'idiom-yu-hou-chun-sun',
    hall: 'idiom',
    subtag: '自然天气',
    title: '雨后春笋',
    pinyin: 'yǔ hòu chūn sǔn',
    hook: '一场润物甘霖落完，竹林里尖尖的嫩芽一夜之间冒出好多——',
    memoryLine: '一场春雨后，竹笋呼啦啦全冒头啦！',
    story: '竹笋在湿润的春雨后生长飞快，古人用来比喻新鲜有趣的好点子、好事物一下子大量涌现出来。',
    example: '聊起周末怎么搭积木，孩子的好主意像雨后春笋一样冒个不停。',
    chars: ['雨', '后', '春', '笋'],
    distractors: ['风', '前', '夏', '竹'],
    related: [
      { id: 'cul-guyu', reason: '谷雨时节正有“雨生百谷”的说法' },
      { id: 'sci-cloud-to-rain', reason: '雨水是从哪朵云里落下来的？' },
      { id: 'idiom-chun-nuan-hua-kai', reason: '同为充满生机的春日成语' },
    ],
  },

  // ===================== 2. 成语汉字馆 · 动物智慧 (8) =====================
  {
    id: 'idiom-jing-di-zhi-wa',
    hall: 'idiom',
    subtag: '动物智慧',
    title: '井底之蛙',
    pinyin: 'jǐng dǐ zhī wā',
    hook: '一直住在浅井里的青蛙，以为天空只有井口那么大——',
    memoryLine: '只看井口以为天就这么大，多走多看眼界才宽广！',
    story: '出自《庄子》，浅井青蛙向东海大龟炫耀井里的快乐，大龟讲起大海的辽阔，青蛙才明白外面还有更大的世界。',
    example: '多听听别人的想法、多翻翻不同主题的知识卡，就不会当井底之蛙。',
    chars: ['井', '底', '之', '蛙'],
    distractors: ['水', '下', '小', '龟'],
    related: [
      { id: 'idiom-mang-ren-mo-xiang', reason: '同样提醒我们看清事物的全貌' },
      { id: 'cul-caochong', reason: '另一则和大象有关的古代智慧故事' },
      { id: 'emo-turn-taking', reason: '听听对方的视角，世界会大一倍' },
    ],
  },
  {
    id: 'idiom-mang-ren-mo-xiang',
    hall: 'idiom',
    subtag: '动物智慧',
    title: '盲人摸象',
    pinyin: 'máng rén mō xiàng',
    hook: '几个人各自摸到大象的耳朵、腿或尾巴，就以为整头大象只像扇子或柱子——',
    memoryLine: '只摸到一部分猜不出全貌，合起来拼图才完整！',
    story: '几个人分别摸到象牙、象耳、象腿、象尾，各说各的道理争论不休；其实每个人只接触到了大象的一部分。',
    example: '认识一个新问题时，把不同角度的线索拼在一起，就不会像盲人摸象。',
    chars: ['盲', '人', '摸', '象'],
    distractors: ['众', '手', '看', '马'],
    related: [
      { id: 'cul-caochong', reason: '看看曹冲怎样把大象化整为零称重量' },
      { id: 'idiom-jing-di-zhi-wa', reason: '对比眼界与全面观察的寓言' },
      { id: 'sci-cat-whiskers', reason: '动物不用眼睛也能靠胡须“量”世界！' },
    ],
  },
  {
    id: 'idiom-wang-yang-bu-lao',
    hall: 'idiom',
    subtag: '动物智慧',
    title: '亡羊补牢',
    pinyin: 'wáng yáng bǔ láo',
    hook: '羊圈破了个洞跑掉一只羊，牧羊人赶紧修好洞口，剩下的羊再也没丢——',
    memoryLine: '发现漏洞立刻修补，什么时候改都不算晚！',
    story: '出自《战国策》，“亡”是丢失，“牢”是羊圈。发现出错后不懊恼放弃，及时补救，就能防止后面再吃亏。',
    example: '拼错一个字块没关系，找出来换对就是亡羊补牢。',
    chars: ['亡', '羊', '补', '牢'],
    distractors: ['丢', '牛', '修', '圈'],
    related: [
      { id: 'idiom-wei-yu-chou-mou', reason: '对比：一个事后及时补，一个事前早准备' },
      { id: 'idiom-shui-di-shi-chuan', reason: '犯错后坚持改进的力量' },
      { id: 'emo-listen-first', reason: '孩子犯错时，先安抚再一起想补救办法' },
    ],
  },
  {
    id: 'idiom-ke-zhou-qiu-jian',
    hall: 'idiom',
    subtag: '动物智慧',
    title: '刻舟求剑',
    pinyin: 'kè zhōu qiú jiàn',
    hook: '宝剑掉进江里，他却只在前进的船边刻个记号，等船靠岸再顺着记号下水找——',
    memoryLine: '船在往前走、剑留在原地，看问题要跟着变化走！',
    story: '出自《吕氏春秋》，楚国人忘了船在移动而江底的剑不动，故事提醒我们遇到变化时不能死守旧记号。',
    example: '这其实还藏着物理学里的“参照物”概念——船和河岸谁在动？',
    chars: ['刻', '舟', '求', '剑'],
    distractors: ['划', '船', '找', '刀'],
    related: [
      { id: 'sci-ice-floats', reason: '为什么剑会沉到水底，而冰块会浮在水面？' },
      { id: 'cul-caochong', reason: '同样在船边刻记号，为什么曹冲的方法却行得通？' },
      { id: 'idiom-yi-ju-liang-de', reason: '灵活思考、一招解决两件事' },
    ],
  },
  {
    id: 'idiom-hua-she-tian-zu',
    hall: 'idiom',
    subtag: '动物智慧',
    title: '画蛇添足',
    pinyin: 'huà shé tiān zú',
    hook: '明明已经最快画完一条蛇，偏要多画几只脚，结果反而弄巧成拙输了比赛——',
    memoryLine: '蛇本来就没有脚，多此一举反而坏了事！',
    story: '出自《战国策》，几人比赛画蛇赢一壶酒，最先画完的人得意地给蛇添上脚，结果酒被第二名端走了。',
    example: '画画或搭积木觉得刚刚好就可以收手，不用画蛇添足。',
    chars: ['画', '蛇', '添', '足'],
    distractors: ['写', '龙', '加', '手'],
    related: [
      { id: 'sci-cat-whiskers', reason: '动物身上哪些看似多余的部位其实大有用处？' },
      { id: 'idiom-yi-ju-liang-de', reason: '对比：恰到好处的巧思 vs 多此一举' },
      { id: 'idiom-ke-zhou-qiu-jian', reason: '同为《战国策》/先秦经典寓言' },
    ],
  },
  {
    id: 'idiom-hu-jia-hu-wei',
    hall: 'idiom',
    subtag: '动物智慧',
    title: '狐假虎威',
    pinyin: 'hú jiǎ hǔ wēi',
    hook: '小狐狸走在老虎前面，林中动物全吓跑了，老虎还以为大家在怕狐狸——',
    memoryLine: '狐狸借着身后老虎的威风吓人，识破表象看本质！',
    story: '出自《战国策》，“假”是借的意思。狐狸聪明脱险的故事后来用来形容借别人的势头唬人。',
    example: '判断一件事真假时，别只看表面声势，要看看背后的真正原因。',
    chars: ['狐', '假', '虎', '威'],
    distractors: ['狼', '借', '狮', '风'],
    related: [
      { id: 'sci-bat-echo', reason: '大自然里还有哪些动物的奇特生存本领？' },
      { id: 'idiom-bu-feng-zhuo-ying', reason: '同样提醒我们别被假象迷惑' },
      { id: 'idiom-hua-she-tian-zu', reason: '同出自《战国策》的动物寓言' },
    ],
  },
  {
    id: 'idiom-ye-gong-hao-long',
    hall: 'idiom',
    subtag: '动物智慧',
    title: '叶公好龙',
    pinyin: 'yè gōng hào lóng',
    hook: '屋里到处画满龙、天天说最爱龙，真龙把头探进窗户时他却吓得转身就跑——',
    memoryLine: '嘴上说喜欢、真遇上却躲开，真心热爱要经得起实践！',
    story: '出自汉代《新序》，提醒我们光停在口头上说喜欢不够，真正亲手去接触、了解才算真热爱。',
    example: '喜欢小动物或科学实验，亲手观察记录一次，才不会变成叶公好龙。',
    chars: ['叶', '公', '好', '龙'],
    distractors: ['木', '王', '爱', '虎'],
    related: [
      { id: 'idiom-xun-gen-jiu-di', reason: '真正的好奇心会推着你亲手去探究' },
      { id: 'sci-bat-echo', reason: '认识一种常被误解但超酷的夜行动物：蝙蝠' },
      { id: 'idiom-hu-jia-hu-wei', reason: '再读一个好玩的动物成语故事' },
    ],
  },
  {
    id: 'idiom-shui-luo-shi-chu',
    hall: 'idiom',
    subtag: '动物智慧',
    title: '水落石出',
    pinyin: 'shuǐ luò shí chū',
    hook: '秋冬溪流变浅退去，藏在河床下的鹅卵石露了出来，比喻真相大白——',
    memoryLine: '溪水退下露出石头，事情的真相全都明明白白！',
    story: '出自欧阳修《醉翁亭记》和苏轼《后赤壁赋》，原写秋冬水位下降露出河石，后来比喻查清全部真相。',
    example: '一步步核对线索之后，这道小谜题终于水落石出啦！',
    chars: ['水', '落', '石', '出'],
    distractors: ['河', '退', '山', '现'],
    related: [
      { id: 'sci-ice-floats', reason: '冬天水面和冰块的奇妙物理特性' },
      { id: 'idiom-bo-yun-jian-ri', reason: '同样形容疑惑解开、真相明了' },
      { id: 'idiom-xun-gen-jiu-di', reason: '追根问底才能让真相水落石出' },
    ],
  },

  // ===================== 3. 成语汉字馆 · 光影物理 (8) =====================
  {
    id: 'idiom-li-gan-jian-ying',
    hall: 'idiom',
    subtag: '光影物理',
    title: '立竿见影',
    pinyin: 'lì gān jiàn yǐng',
    hook: '阳光下刚把长木棍竖在院中，地面立刻映出清晰轮廓，形容见效极快——',
    memoryLine: '太阳下竖竿立刻出影子，光走直线快得眨眼见效！',
    story: '出自《周髀算经》，古人竖立木竿测量日影，因为光沿直线高速传播，竿一立影即现，后来形容办法立刻奏效。',
    example: '把书桌上的杂物收进盒子，桌面立竿见影地清爽起来。',
    chars: ['立', '竿', '见', '影'],
    distractors: ['竖', '竹', '看', '光'],
    related: [
      { id: 'sci-shadow-length', reason: '为什么太阳越高，竹竿的影子反而越短？' },
      { id: 'cul-sundial', reason: '古人正是靠“立竿见影”发明了日晷！' },
      { id: 'idiom-yi-cun-guang-yin', reason: '古人用一寸日影的长度来珍惜时间' },
    ],
  },
  {
    id: 'idiom-yi-cun-guang-yin',
    hall: 'idiom',
    subtag: '光影物理',
    title: '一寸光阴',
    pinyin: 'yī cùn guāng yīn',
    hook: '古人看日晷上太阳影子挪动一寸的距离，用来形容时间非常宝贵——',
    memoryLine: '日晷上的影子挪过一寸，提醒我们珍惜好时光！',
    story: '“光阴”原本就是日光与阴影的意思。古人没有电子表，全靠观察日晷上影子移动的寸分来感知时间流逝。',
    example: '放下手机专心陪孩子聊五分钟，就是最暖的一寸光阴。',
    chars: ['一', '寸', '光', '阴'],
    distractors: ['半', '尺', '日', '影'],
    related: [
      { id: 'cul-sundial', reason: '看看日晷上影子是怎么报时的' },
      { id: 'idiom-li-gan-jian-ying', reason: '同样来自古代测日影的成语' },
      { id: 'emo-turn-taking', reason: '高质量陪伴不在长短，而在彼此专心' },
    ],
  },
  {
    id: 'idiom-bu-feng-zhuo-ying',
    hall: 'idiom',
    subtag: '光影物理',
    title: '捕风捉影',
    pinyin: 'bǔ fēng zhuō yǐng',
    hook: '想用手抓住看不见的风、捞起摸不着的影子，比喻没有根据地瞎猜——',
    memoryLine: '风和影子都抓不住，说话做事要讲真凭实据！',
    story: '出自《汉书》，风是流动的空气、影子是光线被挡住留下的暗区，都不是能抓进手心的实体，故比喻毫无根据的猜测。',
    example: '还没问清楚原因就胡乱猜，可不就是捕风捉影吗？',
    chars: ['捕', '风', '捉', '影'],
    distractors: ['抓', '云', '找', '光'],
    related: [
      { id: 'sci-how-wind-blows', reason: '看不见的风到底是什么物质在动？' },
      { id: 'sci-shadow-length', reason: '影子没有重量，那它怎么形成的？' },
      { id: 'idiom-shui-luo-shi-chu', reason: '反义关联：靠线索查清真相' },
    ],
  },
  {
    id: 'idiom-ju-zhong-ruo-qing',
    hall: 'idiom',
    subtag: '光影物理',
    title: '举重若轻',
    pinyin: 'jǔ zhòng ruò qīng',
    hook: '举起很沉的东西却像拎起羽毛一样轻松，形容找准巧法或本领游刃有余——',
    memoryLine: '找对支点借巧劲，沉甸甸的重物也能轻松托起！',
    story: '“若”是好像的意思。原指力气大或方法巧，在物理里就像省力杠杆：动力臂越长，举起沉重物体时手感就越轻快！',
    example: '玩跷跷板时往外端多挪一小步，一下子就能举重若轻地翘起爸爸。',
    chars: ['举', '重', '若', '轻'],
    distractors: ['抬', '沉', '如', '千'],
    related: [
      { id: 'sci-lever-power', reason: '揭秘杠杆省力的物理小秘密' },
      { id: 'cul-steelyard', reason: '小小秤砣压千斤：古人杆秤的智慧' },
      { id: 'idiom-quan-heng-li-bi', reason: '“权衡”二字原本就是秤砣和秤杆！' },
    ],
  },
  {
    id: 'idiom-quan-heng-li-bi',
    hall: 'idiom',
    subtag: '光影物理',
    title: '权衡利弊',
    pinyin: 'quán héng lì bì',
    hook: '像用秤砣和秤杆称重一样，把好处和坏处放在两边仔细比较再做决定——',
    memoryLine: '“权”是秤砣“衡”是秤杆，两边比清再做选择！',
    story: '古代称重工具中，“权”指可以挪动的秤砣，“衡”指横着的秤杆；挪动秤砣让秤杆平衡，引申为冷静比较得失。',
    example: '出门带太多玩具会背不动，少带又怕无聊，挑最爱的一件就是权衡利弊。',
    chars: ['权', '衡', '利', '弊'],
    distractors: ['平', '称', '好', '坏'],
    related: [
      { id: 'cul-steelyard', reason: '认识古代杆秤和“定盘星”' },
      { id: 'sci-lever-power', reason: '秤杆平衡背后的力矩科学' },
      { id: 'idiom-ju-zhong-ruo-qing', reason: '同样藏着杠杆巧劲的成语' },
    ],
  },
  {
    id: 'idiom-zao-bi-tou-guang',
    hall: 'idiom',
    subtag: '光影物理',
    title: '凿壁偷光',
    pinyin: 'záo bì tōu guāng',
    hook: '小时候家里买不起蜡烛，就在墙上凿一个小孔，借邻居漏过来的光读书——',
    memoryLine: '小孔透进一束亮光，勤奋好学不怕条件简单！',
    story: '出自西汉匡衡的故事：光沿直线穿过小孔照在书页上，他借着微弱的灯光坚持读书，最终成为大学问家。',
    example: '这个故事里除了勤奋，也用到了“光沿直线传播”的光学现象！',
    chars: ['凿', '壁', '偷', '光'],
    distractors: ['挖', '墙', '借', '灯'],
    related: [
      { id: 'sci-shadow-length', reason: '光沿直线传播：小孔和影子的共同秘密' },
      { id: 'cul-movable-type', reason: '古代读书人让书本普及的伟大发明：活字印刷' },
      { id: 'idiom-shui-di-shi-chuan', reason: '同样讲每天坚持一点点的力量' },
    ],
  },
  {
    id: 'idiom-wu-guang-shi-se',
    hall: 'idiom',
    subtag: '光影物理',
    title: '五光十色',
    pinyin: 'wǔ guāng shí sè',
    hook: '阳光穿过水滴或水晶时折射出红橙黄绿青蓝紫，色彩丰富耀眼——',
    memoryLine: '白光里藏着七色彩虹，世界顿时五光十色！',
    story: '出自南朝江淹的《丽色赋》，形容光线与色彩斑斓多变。雨后阳光穿过小水珠色散出彩虹，正是大自然最美的五光十色。',
    example: '肥皂泡在太阳下转着圈，表面反射出五光十色的波纹。',
    chars: ['五', '光', '十', '色'],
    distractors: ['七', '彩', '百', '亮'],
    related: [
      { id: 'sci-rainbow-colors', reason: '透明的白光怎么变出七种颜色？' },
      { id: 'idiom-bo-yun-jian-ri', reason: '雨后放晴最容易看到五光十色的彩虹' },
      { id: 'sci-cloud-to-rain', reason: '水滴既是雨的来源，也是彩虹的小棱镜' },
    ],
  },
  {
    id: 'idiom-hui-sheng-hui-se',
    hall: 'idiom',
    subtag: '光影物理',
    title: '绘声绘色',
    pinyin: 'huì shēng huì sè',
    hook: '讲故事的时候不仅画出画面感，还配上各种声音，让人仿佛亲眼看见——',
    memoryLine: '有声音有画面，把故事讲得活灵活现！',
    story: '“绘”是描绘，“声”指声音，“色”指神情色彩。形容讲述或描写非常生动传神，让人听得入迷。',
    example: '在心情小电台当主播时，给今天的天气配个声音暗号，就讲得绘声绘色！',
    chars: ['绘', '声', '绘', '色'],
    distractors: ['画', '音', '说', '彩'],
    related: [
      { id: 'emo-weather-name', reason: '在心情小电台里试试绘声绘色地播报' },
      { id: 'sci-bat-echo', reason: '声音除了讲故事，还能帮动物“看”路！' },
      { id: 'idiom-wu-guang-shi-se', reason: '对比两个带“色”字的生动成语' },
    ],
  },

  // ===================== 4. 成语汉字馆 · 生活哲理 (8) =====================
  {
    id: 'idiom-shui-di-shi-chuan',
    hall: 'idiom',
    subtag: '生活哲理',
    title: '水滴石穿',
    pinyin: 'shuǐ dī shí chuān',
    hook: '屋檐下小小露珠日复一日落在同一块青岩上，久了竟砸出小洞——',
    memoryLine: '每天坚持一小滴，日积月累也能办成大事！',
    story: '出自《汉书》“泰山之溜穿石”，比喻哪怕每次力量很小，只要方向不变、持续积累，就能做出惊人的成果。',
    example: '每天只玩 3 分钟成语活字印坊，一个月下来也能轻松记住几十个成语！',
    chars: ['水', '滴', '石', '穿'],
    distractors: ['雨', '落', '山', '破'],
    related: [
      { id: 'idiom-zao-bi-tou-guang', reason: '古人坚持学习的经典故事' },
      { id: 'idiom-wang-yang-bu-lao', reason: '不怕犯错，改完继续坚持' },
      { id: 'cul-movable-type', reason: '毕昇反复试验泥字块，才发明活字印刷' },
    ],
  },
  {
    id: 'idiom-yi-ju-liang-de',
    hall: 'idiom',
    subtag: '生活哲理',
    title: '一举两得',
    pinyin: 'yī jǔ liǎng dé',
    hook: '只做了一件事情，却同时收获了两种好处——',
    memoryLine: '动一次脑筋办一次事，同时收获两份开心！',
    story: '出自《晋书》，形容安排巧妙、动脑筋找方法，一次行动就能同时实现两个愿望。',
    example: '亲子一起玩成语印坊，既陪孩子开心玩了游戏，又顺便记住了典故，真是一举两得！',
    chars: ['一', '举', '两', '得'],
    distractors: ['双', '动', '三', '赢'],
    related: [
      { id: 'cul-caochong', reason: '曹冲借船称象，巧办法一举解难题' },
      { id: 'idiom-hua-she-tian-zu', reason: '对比：巧思一举两得 vs 多余画蛇添足' },
      { id: 'idiom-ju-zhong-ruo-qing', reason: '同样讲究用巧办法胜过蛮力' },
    ],
  },
  {
    id: 'idiom-xun-gen-jiu-di',
    hall: 'idiom',
    subtag: '生活哲理',
    title: '寻根究底',
    pinyin: 'xún gēn jiū dǐ',
    hook: '对好奇的事情不满足于知道一半，非要顺着藤蔓把真正的原因弄明白——',
    memoryLine: '顺着好奇心问到底，把来龙去脉全弄懂！',
    story: '就像拉着瓜藤找到树根一样，形容爱思考、喜欢追问“为什么”，把知识的源头和联系都搞清楚。',
    example: '在知识星图里顺着关联卡一路点下去，就是最好玩的寻根究底！',
    chars: ['寻', '根', '究', '底'],
    distractors: ['找', '本', '问', '源'],
    related: [
      { id: 'idiom-yi-ye-zhi-qiu', reason: '先发现小线索，再寻根究底' },
      { id: 'idiom-shui-luo-shi-chu', reason: '寻根究底之后，真相自然水落石出' },
      { id: 'sci-rainbow-colors', reason: '用好奇心追问：彩虹的颜色从哪来？' },
    ],
  },
  {
    id: 'idiom-jiang-xin-bi-xin',
    hall: 'idiom',
    subtag: '生活哲理',
    title: '将心比心',
    pinyin: 'jiāng xīn bǐ xīn',
    hook: '站在对方的角度想一想：如果这件事发生在我身上，我会是什么心情？',
    memoryLine: '换到对方的位置感受一下，就能多一份体谅！',
    story: '出自宋代《朱子语类》，“将”是拿的意思。拿自己的心去比照别人的心，是亲子与朋友相处最温暖的钥匙。',
    example: '玩心情小电台时大人和孩子交换话筒，正是在练习将心比心。',
    chars: ['将', '心', '比', '心'],
    distractors: ['换', '情', '对', '意'],
    related: [
      { id: 'emo-turn-taking', reason: '交换主播与听众，体验彼此的感受' },
      { id: 'emo-listen-first', reason: '先听懂心情，再商量办法' },
      { id: 'idiom-he-feng-xi-yu', reason: '带着体谅，说话自然和风细雨' },
    ],
  },
  {
    id: 'idiom-qi-xin-xie-li',
    hall: 'idiom',
    subtag: '生活哲理',
    title: '齐心协力',
    pinyin: 'qí xīn xié lì',
    hook: '大家心里想着同一个目标，一起出主意、一起出力气，难关一下子就过去——',
    memoryLine: '心往一处想、劲往一处使，合作最有力！',
    story: '出自《墨子》，强调团队或家人互相配合，比单打独斗更有办法也更有乐趣。',
    example: '大人出提示、孩子挑活字，一家人齐心协力盖出五枚朱红印！',
    chars: ['齐', '心', '协', '力'],
    distractors: ['同', '手', '合', '气'],
    related: [
      { id: 'emo-turn-taking', reason: '轮流合作让每个人都被看见' },
      { id: 'cul-movable-type', reason: '一本书的印制需要刻字、排版、刷墨齐心协力' },
      { id: 'idiom-jiang-xin-bi-xin', reason: '互相理解是齐心协力的基础' },
    ],
  },
  {
    id: 'idiom-wen-gu-zhi-xin',
    hall: 'idiom',
    subtag: '生活哲理',
    title: '温故知新',
    pinyin: 'wēn gù zhī xīn',
    hook: '回头重温以前学过的知识，每次再看都会冒出新的理解和发现——',
    memoryLine: '隔两天回头复习旧知识，记得更牢还会有新收获！',
    story: '出自《论语》，“温”是温习，“故”是学过的旧知识。间隔复习正是大脑把短期记忆变成长期记忆的秘密武器！',
    example: '成语活字印坊每次开局都会悄悄混入 1–2 个学过的词，帮你轻松温故知新。',
    chars: ['温', '故', '知', '新'],
    distractors: ['复', '旧', '学', '明'],
    related: [
      { id: 'idiom-shui-di-shi-chuan', reason: '温故知新 + 每天一点点 = 稳稳记住' },
      { id: 'idiom-xun-gen-jiu-di', reason: '把新旧知识连成网，复习更有趣' },
      { id: 'cul-movable-type', reason: '活字可以拆开重排复用，就像知识融会贯通' },
    ],
  },
  {
    id: 'idiom-ru-mu-chun-feng',
    hall: 'idiom',
    subtag: '生活哲理',
    title: '如沐春风',
    pinyin: 'rú mù chūn fēng',
    hook: '和温柔友善的人聊天，整个人舒服得像被暖洋洋的春风轻轻拂过一样——',
    memoryLine: '被人温柔倾听和鼓励时，就像吹到了暖暖的春风！',
    story: '出自宋代朱熹记述程颐教书的故事：学生听他娓娓道来、耐心启发，感觉像坐在春风里一样舒畅温暖。',
    example: '在心情小电台收到听众的暖光回波时，心里就会如沐春风。',
    chars: ['如', '沐', '春', '风'],
    distractors: ['像', '吹', '暖', '雨'],
    related: [
      { id: 'emo-listen-first', reason: '温柔复述让孩子感到如沐春风' },
      { id: 'idiom-he-feng-xi-yu', reason: '同样用春风形容温柔的相处' },
      { id: 'idiom-chun-nuan-hua-kai', reason: '春天里的温暖画面' },
    ],
  },
  {
    id: 'idiom-miao-bi-sheng-hua',
    hall: 'idiom',
    subtag: '生活哲理',
    title: '妙笔生花',
    pinyin: 'miào bǐ shēng huā',
    hook: '形容写出来的文章或画出来的故事精彩极了，就像笔尖开出了漂亮的花朵——',
    memoryLine: '用对好词讲好故事，笔尖就像开出小花朵！',
    story: '传说诗仙李白年少时梦见笔头开出鲜花，后来文采出众；人们便用“妙笔生花”称赞生动巧妙的表达。',
    example: '把学到的成语用在生活聊天和小日记里，你也能慢慢妙笔生花！',
    chars: ['妙', '笔', '生', '花'],
    distractors: ['巧', '纸', '开', '画'],
    related: [
      { id: 'idiom-hui-sheng-hui-se', reason: '说得绘声绘色，写得妙笔生花' },
      { id: 'cul-movable-type', reason: '好文章借着活字印刷传给更多人读' },
      { id: 'idiom-wen-gu-zhi-xin', reason: '多温习好词，表达自然更丰富' },
    ],
  },

  // ===================== 5. 自然科学馆 (8) =====================
  {
    id: 'sci-cloud-to-rain',
    hall: 'science',
    subtag: '天气与水循环',
    title: '云是怎么变成雨的？',
    hook: '软绵绵飘在天上的白云，为什么有时候会变成一滴滴小雨落下来？',
    memoryLine: '无数小水滴在云里抱团变重，空气托不住就落成雨！',
    story: '地面的水晒热蒸发变成水蒸气飘到高空，遇冷凝结成极小的水滴聚成云；当小水滴不断碰撞合并、重到上升气流托不住时，就化作雨点落回大地。',
    example: '洗澡时浴室镜子上的小水珠越聚越大最后流下来，就是迷你版的“下雨”！',
    quiz: {
      question: '云里的小水滴怎样才会变成雨点落下来？',
      options: ['碰撞抱团变重，气流托不住了', '晒太阳太热，云朵化成了水'],
      answerIndex: 0,
      praise: '答对啦！无数小水滴抱团变重，空气托不住就会落成雨。',
      gentleHint: '想想浴室镜子上的小水珠：要越聚越大、变重后才会往下流哦！',
    },
    radioSky: 'rain',
    related: [
      { id: 'idiom-wei-yu-chou-mou', reason: '成语馆：趁下雨前提前准备' },
      { id: 'cul-guyu', reason: '民俗馆：春雨滋润农作物的节气“谷雨”' },
      { id: 'sci-rainbow-colors', reason: '雨停放晴时，小水滴还能变出彩虹！' },
    ],
  },
  {
    id: 'sci-shadow-length',
    hall: 'science',
    subtag: '光学秘密',
    title: '为什么中午影子最短？',
    hook: '早晚出门时你的影子被拉得像巨人，可到了正午却缩在脚底一小团——',
    memoryLine: '光沿直线走，太阳头顶照时影最短、斜照时影最长！',
    story: '光线沿着直线传播，遇到不透明的身体或竹竿就被挡住留下影子。早上和傍晚太阳贴近地平线斜射，影子被拉得很长；正午太阳高挂头顶，影子就缩得最短。',
    example: '晚上用手电筒从正上方和斜侧面照一只小水杯，立刻能亲眼看见影子变短变长！',
    quiz: {
      question: '拿手电筒从哪个方向照小水杯，影子会变得最长？',
      options: ['从正上方往下照', '贴近桌面斜着照过去'],
      answerIndex: 1,
      praise: '真敏锐！光线越斜，被挡住拉出的影子就越长。',
      gentleHint: '回忆一下正午太阳在头顶时影子缩在脚底，那斜着照呢？',
    },
    radioSky: 'sun',
    related: [
      { id: 'idiom-li-gan-jian-ying', reason: '成语馆：竖起竹竿立刻看见影子' },
      { id: 'cul-sundial', reason: '民俗馆：古人利用影子转动发明的日晷' },
      { id: 'idiom-zao-bi-tou-guang', reason: '成语馆：同样运用光沿直线传播的小孔透光' },
    ],
  },
  {
    id: 'sci-lever-power',
    hall: 'science',
    subtag: '趣味力学',
    title: '杠杆为什么能省力？',
    hook: '小朋友坐跷跷板，只要往远离中间支点的一端挪一挪，竟然能翘起爸爸！',
    memoryLine: '离支点越远越省力，长长的手柄帮你放大力气！',
    story: '一根硬棒绕着固定支点转动就是杠杆。当你按压的那一端离支点比另一端更远时（动力臂更长），就能用很小的力气撬动很重的物体。剪刀、撬棍和杆秤都藏着它。',
    example: '下次开铁盒盖或玩跷跷板时，试试靠中间坐和靠外边坐的区别。',
    quiz: {
      question: '小朋友想在跷跷板上轻松翘起爸爸，应该往哪边挪？',
      options: ['尽量靠中间、贴近支点坐', '尽量靠外端、离中间支点远一点'],
      answerIndex: 1,
      praise: '答对啦！离支点越远动力臂越长，就能举重若轻！',
      gentleHint: '记住小口诀：手柄越长越省力，所以要离支点更远一点哦。',
    },
    related: [
      { id: 'idiom-ju-zhong-ruo-qing', reason: '成语馆：借巧劲托起大重量的“举重若轻”' },
      { id: 'cul-steelyard', reason: '民俗馆：把杠杆做成秤的古代杆秤' },
      { id: 'idiom-quan-heng-li-bi', reason: '成语馆：“权衡”原本就是调杠杆平衡' },
    ],
  },
  {
    id: 'sci-rainbow-colors',
    hall: 'science',
    subtag: '光学秘密',
    title: '彩虹为什么有七种颜色？',
    hook: '太阳光看起来是透明无色的，怎么穿过雨后空气就排出了红橙黄绿青蓝紫？',
    memoryLine: '白光其实是七色光的大合唱，小水滴帮它们排开队！',
    story: '看似白色的阳光其实由七种不同颜色的光混合而成。雨后空中漂浮着无数细小水珠，像迷你三棱镜一样把不同颜色的光折射弯折成不同角度，于是七色彩虹就在天空展开了。',
    example: '晴天背对太阳用小喷壶喷出水雾，在阳台也能造出一道迷你彩虹！',
    quiz: {
      question: '雨后天空里是什么充当了“迷你三棱镜”，把阳光分出七色？',
      options: ['漂浮在空中的无数小水珠', '刮过天空的凉风'],
      answerIndex: 0,
      praise: '没错！无数悬浮的小水珠折射阳光，排出了七色彩虹。',
      gentleHint: '想一想：阳台造彩虹时，我们是用喷壶喷出什么才看到的？',
    },
    radioSky: 'cloud',
    related: [
      { id: 'idiom-wu-guang-shi-se', reason: '成语馆：形容色彩斑斓的“五光十色”' },
      { id: 'sci-cloud-to-rain', reason: '先有空气里的小水滴，才有雨和彩虹' },
      { id: 'idiom-bo-yun-jian-ri', reason: '成语馆：云开日出见晴空' },
    ],
  },
  {
    id: 'sci-how-wind-blows',
    hall: 'science',
    subtag: '天气与空气',
    title: '风是怎么吹起来的？',
    hook: '空气明明看不见也摸不着，是什么力量推着空气跑起来、吹动树叶？',
    memoryLine: '热空气变轻往上跑，冷空气赶来补位就成了风！',
    story: '太阳把地面晒热后，受热的空气膨胀变轻向上升，留下空位；旁边较凉、较重的空气就会立刻流动过来补位。空气从气压高流向气压低，流动起来就是我们感受到的风。',
    example: '夏天打开空调房门的一瞬间，脚边感受到凉风涌出，就是冷热空气在流动！',
    quiz: {
      question: '太阳把地面晒热后，变热的空气会朝哪个方向跑？',
      options: ['变重往地面沉，把树叶压弯', '变轻往高处升，旁边的冷空气来补位'],
      answerIndex: 1,
      praise: '完全正确！热空气上升、冷空气补位，空气跑起来就是风。',
      gentleHint: '想想热气球为什么能飞上天？因为热空气更轻哦！',
    },
    radioSky: 'wind',
    related: [
      { id: 'idiom-he-feng-xi-yu', reason: '成语馆：温柔的“和风细雨”' },
      { id: 'idiom-bu-feng-zhuo-ying', reason: '成语馆：抓不住的风和影' },
      { id: 'idiom-feng-he-ri-li', reason: '成语馆：暖风配阳光的“风和日丽”' },
    ],
  },
  {
    id: 'sci-bat-echo',
    hall: 'science',
    subtag: '动物奥秘',
    title: '蝙蝠黑夜为什么不撞墙？',
    hook: '漆黑的洞穴里伸手不见五指，蝙蝠高速飞来飞去却能精准躲开细树枝——',
    memoryLine: '嘴里发出超声波、耳朵接回声，用声音在脑海画地图！',
    story: '蝙蝠飞行时会不断发出人耳听不见的高频超声波，声波碰到障碍物或小虫子会反弹成回声；蝙蝠靠大耳朵分辨回声返回的时间和方向，就像自带声呐雷达一样看清前路。',
    example: '人在空旷山谷或长走廊里拍拍手听回声，也是声音反弹的原理哦！',
    quiz: {
      question: '蝙蝠在漆黑洞穴里高速飞行，主要靠什么避开障碍物？',
      options: ['发出超声波并听回声定位', '像猫头鹰一样靠大眼睛夜视'],
      answerIndex: 0,
      praise: '厉害！蝙蝠靠超声波回声在脑海里“画”出立体地图。',
      gentleHint: '在完全没有光的黑洞里，眼睛也看不见，它靠的是声音反弹哦。',
    },
    related: [
      { id: 'idiom-hui-sheng-hui-se', reason: '成语馆：声音带来的奇妙画面感' },
      { id: 'sci-cat-whiskers', reason: '看看猫咪怎样用胡须在暗处探测空间' },
      { id: 'idiom-ye-gong-hao-long', reason: '别只凭传闻怕蝙蝠，了解科学真有趣' },
    ],
  },
  {
    id: 'sci-cat-whiskers',
    hall: 'science',
    subtag: '动物奥秘',
    title: '小猫的胡须有什么用？',
    hook: '小猫脸颊两侧长长的胡须可不是为了耍帅，千万不能随便剪掉哦——',
    memoryLine: '猫胡须是自带的“宽度尺”，量一量洞口钻不钻得过！',
    story: '猫咪两侧胡须展开的宽度刚好和它身体最宽的地方差不多，而且胡须根部连着灵敏的神经，能感知极细微的气流和碰撞，帮它在钻纸箱或夜里走路时迅速判断空间大小。',
    example: '下次观察小猫钻沙发缝前，注意看它的胡须是不是先轻轻探一探！',
    quiz: {
      question: '为什么千万不能随便把小猫的胡须剪短？',
      options: ['剪掉后猫咪会认不出主人', '它会失去“宽度尺”，钻缝容易卡住或撞到'],
      answerIndex: 1,
      praise: '真贴心！胡须宽度刚好和猫身差不多，是它的天然尺子。',
      gentleHint: '回忆一下猫咪钻纸箱前为什么先拿脸颊探一探？',
    },
    related: [
      { id: 'idiom-hua-she-tian-zu', reason: '对比：画蛇添足是多余，猫胡须却是刚需！' },
      { id: 'idiom-mang-ren-mo-xiang', reason: '成语馆：靠触觉感知世界的不同方式' },
      { id: 'sci-bat-echo', reason: '同属动物自带的神奇“天然传感器”' },
    ],
  },
  {
    id: 'sci-ice-floats',
    hall: 'science',
    subtag: '物质奇观',
    title: '冰为什么会浮在水面上？',
    hook: '石头和铁块丢进水里都会沉底，为什么硬邦邦的冰块却总是稳稳浮在水面？',
    memoryLine: '水结冰会悄悄变“胖”变轻，冰盖反而像棉被护住水底小鱼！',
    story: '水在 0℃ 结冰时，水分子会排成带空隙的六角形晶体，体积变大、密度反而比液态水小约 9%，所以冰会浮在水面。冬天湖面结冰隔住冷风，冰层下的水还能让鱼儿安全过冬。',
    example: '在家里装一杯水放进一块冰，仔细看冰块是不是大部分在水下、露出一小截在水面？',
    quiz: {
      question: '一瓶装得满满的水放进冷冻室结冰后，体积会怎样变化？',
      options: ['变大变“胖”，同体积比液态水更轻', '缩水变小，沉到杯子最底下'],
      answerIndex: 0,
      praise: '答对啦！水结冰时分子撑开空隙变轻，所以冰会浮在水面护住小鱼。',
      gentleHint: '正因为冰比同体积的水更轻，它才会浮在水面上哦！',
    },
    related: [
      { id: 'idiom-ke-zhou-qiu-jian', reason: '成语馆：金属宝剑沉水底，冰块却能浮水面' },
      { id: 'idiom-shui-luo-shi-chu', reason: '成语馆：秋冬水面变化露出水底石' },
      { id: 'cul-caochong', reason: '民俗馆：利用水的浮力称大象的曹冲！' },
    ],
  },

  // ===================== 6. 历史民俗馆 (5) =====================
  {
    id: 'cul-movable-type',
    hall: 'culture',
    subtag: '古代发明',
    title: '活字印刷：毕昇的泥字块',
    hook: '以前印一本书要整块木板刻几万个字，北宋工匠毕昇怎样想到把字拆开重排？',
    memoryLine: '单个字块可以自由排列反复用，书本才走进千家万户！',
    story: '约一千年前，北宋匠人毕昇用胶泥刻出一个个独立反字，烧硬后按文章排进铁框刷墨印书；印完还能拆散留着印下一本书，大大提升了印书效率，就是中国四大发明之一的活字印刷术。',
    example: '你刚刚在《成语活字印坊》里挑木字块放进槽再蘸墨盖印，体验的就是活字原理！',
    quiz: {
      question: '毕昇发明的活字印刷术，相比整块雕版最大的妙处是什么？',
      options: ['单个字块可拆散重排、反复使用', '不需要刷墨就能印出彩色字'],
      answerIndex: 0,
      praise: '一语中的！可拆散复用的单个活字，让知识传遍了千家万户。',
      gentleHint: '想想你在成语印坊里，是不是把一个个独立字块排进槽里的？',
    },
    related: [
      { id: 'idiom-wen-gu-zhi-xin', reason: '成语馆：字块反复复用，就像温故知新' },
      { id: 'idiom-miao-bi-sheng-hua', reason: '成语馆：印刷术让妙笔生花的好书广为流传' },
      { id: 'idiom-shui-di-shi-chuan', reason: '工匠一次次试烧泥字，坚持才成功' },
    ],
  },
  {
    id: 'cul-sundial',
    hall: 'culture',
    subtag: '古代计时',
    title: '古人怎样用日晷看时间？',
    hook: '没有电池也没有指针钟表，古人把一根斜斜的铜针插在石盘上就能报时——',
    memoryLine: '太阳从东走到西，日晷针影在刻度盘上慢慢画钟表！',
    story: '日晷（guǐ）由刻满时辰的圆形晷面和一根斜插的晷针组成。随着太阳在天空东升西落，晷针投在石盘上的影子会像时钟指针一样匀速转动，古人一看影尖位置就知道是几时。',
    example: '在阳光下把铅笔插在白纸中央，每隔一小时描一条影子线，就能做出简易小日晷！',
    quiz: {
      question: '古人用日晷看时间时，哪个天气最容易“罢工”看不清刻度？',
      options: ['阳光灿烂的大晴天', '下大雨或伸手不见五指的阴雨夜'],
      answerIndex: 1,
      praise: '太聪明啦！日晷全靠太阳投下的影子指时辰，没太阳就需要漏刻帮忙。',
      gentleHint: '日晷的“指针”其实是谁投下的影子呢？',
    },
    related: [
      { id: 'sci-shadow-length', reason: '科学馆：影子长短和方向变化的光学原理' },
      { id: 'idiom-li-gan-jian-ying', reason: '成语馆：竖竿测影“立竿见影”' },
      { id: 'idiom-yi-cun-guang-yin', reason: '成语馆：日晷上的“一寸光阴”' },
    ],
  },
  {
    id: 'cul-guyu',
    hall: 'culture',
    subtag: '二十四节气',
    title: '二十四节气 · 谷雨',
    hook: '春天最后一个节气叫“谷雨”，名字里藏着一场让禾苗喝饱水的珍贵春雨——',
    memoryLine: '雨生百谷暖春来，正是播种和喝春茶的好时节！',
    story: '每年公历 4 月 20 日前后是谷雨，取自“雨生百谷”。此时寒潮基本结束、雨水明显增多，田里刚播下的种子最需要雨水滋润，江南一带也有谷雨采嫩茶的习俗。',
    example: '谷雨前后带孩子摸摸雨后湿润的泥土，看看小嫩芽一天长高多少！',
    quiz: {
      question: '“谷雨”这个节气名字源自哪句古话？',
      options: ['雨生百谷，春雨滋润新播的庄稼', '谷子成熟，准备收割过冬'],
      answerIndex: 0,
      praise: '记牢啦！谷雨是春天最后一个节气，春雨正好唤醒百谷发芽。',
      gentleHint: '谷雨在 4 月春天，这时候田里刚撒下种子最需要雨水哦！',
    },
    related: [
      { id: 'sci-cloud-to-rain', reason: '科学馆：春雨在云朵里是怎么形成的？' },
      { id: 'idiom-yu-hou-chun-sun', reason: '成语馆：一场春雨后冒头的“雨后春笋”' },
      { id: 'idiom-wei-yu-chou-mou', reason: '成语馆：农忙前先做好准备的“未雨绸缪”' },
    ],
  },
  {
    id: 'cul-caochong',
    hall: 'culture',
    subtag: '古人巧思',
    title: '曹冲称象 · 等量代换',
    hook: '大象重得连最大号杆秤也挂不动，年仅六七岁的曹冲怎样靠一条船和石头称出重量？',
    memoryLine: '画下船身吃水线，换成同重小石头分批称重！',
    story: '曹冲把大象牵上船，在船舷水面齐平处刻条线；再把象牵下来，往船里装石头直到船下沉到同一条线，最后把石头分批称出总重——巧妙运用了浮力与“化整为零”的等量代换思想。',
    example: '装不下的大任务拆成一小块一小块完成，就是生活中最好用的“曹冲称象”法！',
    quiz: {
      question: '曹冲把大象换成石头时，靠什么判断石头总重刚好等于大象？',
      options: ['数一数石头的个数和大象一样高', '船下沉到和刚才大象在船上同一条吃水线'],
      answerIndex: 1,
      praise: '真棒！船下沉到同一条吃水线，说明浮力相等、总重量也相等。',
      gentleHint: '曹冲先在船舷水面齐平处刻了一道线，就是为了对比下沉深度哦。',
    },
    related: [
      { id: 'idiom-ke-zhou-qiu-jian', reason: '对比：同样在船舷刻线，曹冲为什么聪明？' },
      { id: 'idiom-mang-ren-mo-xiang', reason: '成语馆：另一则和大象有关的趣味寓言' },
      { id: 'sci-ice-floats', reason: '科学馆：认识水的浮力奥秘' },
    ],
  },
  {
    id: 'cul-steelyard',
    hall: 'culture',
    subtag: '古人智慧',
    title: '杆秤上的“定盘星”',
    hook: '老菜场里一根长木杆配个小秤砣，秤钩空着时秤砣挂在第一颗小铜星上正好水平——',
    memoryLine: '秤杆第一颗星叫定盘星，靠杠杆平衡称出公平份量！',
    story: '中国传统杆秤是不等臂杠杆的精妙应用：提纽是支点，重物挂在离支点很近的短臂，小秤砣挪到长臂刻度上就能平衡。空秤平衡点的那颗刻度叫“定盘星”，也象征人心里做准星的规矩。',
    example: '原来“权衡”和“秤砣虽小压千斤”说的都是这根古老的木杆秤！',
    quiz: {
      question: '用杆秤称大西瓜时，秤钩挂的西瓜越重，小秤砣要往哪边挪？',
      options: ['往离提纽更远的秤尾方向挪', '往离提纽更近的秤钩方向挪'],
      answerIndex: 0,
      praise: '完全懂啦！西瓜越重，小秤砣就要拉长力臂、往更远端挪才能平衡。',
      gentleHint: '和跷跷板一样，用小秤砣压住大西瓜，要离支点（提纽）更远哦！',
    },
    related: [
      { id: 'sci-lever-power', reason: '科学馆：杆秤背后的不等臂杠杆原理' },
      { id: 'idiom-quan-heng-li-bi', reason: '成语馆：“权”是秤砣，“衡”是秤杆' },
      { id: 'idiom-ju-zhong-ruo-qing', reason: '成语馆：借巧劲托起重物的“举重若轻”' },
    ],
  },

  // ===================== 7. 情绪沟通馆 (3 · 联动心情小电台) =====================
  {
    id: 'emo-weather-name',
    hall: 'emotion',
    subtag: '情绪词汇',
    title: '给情绪起个天气名',
    hook: '孩子说不清“心里闷闷的”是什么感觉时，把心情比作晴天、多云、小雨或起风——',
    memoryLine: '情绪像天气会来也会走，说出来就轻了一半！',
    story: '心理学里把“给感受贴个温和名字”称为情绪命名。用天气比喻心情，既没有好坏对错之分，也能让孩子知道：哪怕今天下小雨，雨停之后天总会放晴。',
    example: '在《心情小电台》拧动旋钮挑一张天气卡，就是每天 5 分钟的情绪命名练习。',
    quiz: {
      question: '把委屈或紧张比作“心里下小雨”，为什么比直接说“不许哭”更好？',
      options: ['因为下雨天不能出门玩', '孩子知道情绪像天气没有错，会来也会放晴'],
      answerIndex: 1,
      praise: '好温暖！给情绪起个温和的名字，心里的石头就轻了一半。',
      gentleHint: '情绪和天气一样没有好坏对错，被温柔命名后更容易慢慢放晴哦。',
    },
    radioSky: 'cloud',
    related: [
      { id: 'idiom-bo-yun-jian-ri', reason: '成语馆：聊开后心里像“拨云见日”' },
      { id: 'idiom-qing-kong-wan-li', reason: '成语馆：开心明亮的“晴空万里”' },
      { id: 'emo-listen-first', reason: '说出心情后，听众怎样回应最暖心？' },
    ],
  },
  {
    id: 'emo-listen-first',
    hall: 'emotion',
    subtag: '温柔倾听',
    title: '先接住感受，再聊办法',
    hook: '孩子委屈的时候，为什么大人一上来就讲大道理，孩子反而更不愿意说了？',
    memoryLine: '先用“我听到你说……”接住心情，办法才听得进去！',
    story: '人在情绪高涨时，大脑更需要确认“我被听见、被理解了”。听众先轻轻复述一遍对方的话，不急着评价或催促，能让情绪风暴慢慢平静下来，之后再一起想办法事半功倍。',
    example: '试试《心情小电台》里的听众小纸条：先发出一束暖光回波，再听主播点点头。',
    quiz: {
      question: '孩子放学哭着说“积木被碰倒了”，听众第一句怎么回最容易聊下去？',
      options: ['“我听到你搭了半天突然倒了，一定很难过”', '“哭有什么用，快重新搭一个不就行了”'],
      answerIndex: 0,
      praise: '暖心满分！先接住感受，孩子平静后就愿意一起想办法啦。',
      gentleHint: '换位想想：自己委屈时，是不是也希望先被听见而不是立刻被催促？',
    },
    related: [
      { id: 'idiom-he-feng-xi-yu', reason: '成语馆：像春风细雨般温和交流' },
      { id: 'idiom-ru-mu-chun-feng', reason: '成语馆：被人温柔倾听的“如沐春风”' },
      { id: 'emo-turn-taking', reason: '下一步：交换话筒，轮到孩子当听众' },
    ],
  },
  {
    id: 'emo-turn-taking',
    hall: 'emotion',
    subtag: '亲子互换',
    title: '轮流当主播与听众',
    hook: '平时总是大人问、孩子答，如果反过来让孩子当电台大听众听大人讲一件小事呢？',
    memoryLine: '互相听见彼此的心声，孩子也学会尊重和体谅！',
    story: '轮流表达与倾听让对话变成平等的合作游戏。当大人用轻松口吻分享一件日常小开心或小忙碌，孩子按下回波灯回应时，孩子会真切体会到“认真听别人说话”的成就感。',
    example: '在《心情小电台》第二轮交换小话筒，把“按回波灯”的仪式交给孩子！',
    quiz: {
      question: '在心情小电台第二轮换孩子当“听众”，大人聊什么最合适？',
      options: ['一长串工作压力和复杂烦恼', '一件真实又轻松的日常小开心或小忙碌'],
      answerIndex: 1,
      praise: '太棒了！轻松真诚的分享，能让孩子体验到“认真倾听”的成就感。',
      gentleHint: '选一件贴近生活、不给孩子心理负担的小事分享最自然哦。',
    },
    related: [
      { id: 'idiom-jiang-xin-bi-xin', reason: '成语馆：换位感受的“将心比心”' },
      { id: 'idiom-qi-xin-xie-li', reason: '成语馆：亲子合作的“齐心协力”' },
      { id: 'emo-weather-name', reason: '回到情绪馆：用天气卡开启今晚的对话' },
    ],
  },
];

export const CARD_BY_ID: Readonly<Record<string, KnowledgeCard>> = Object.fromEntries(
  KNOWLEDGE_CARDS.map(card => [card.id, card]),
);

export const IDIOM_CARDS: readonly KnowledgeCard[] = KNOWLEDGE_CARDS.filter(
  c => c.hall === 'idiom' && c.chars && c.distractors,
);

export function getCard(id: string): KnowledgeCard | null {
  return CARD_BY_ID[id] ?? null;
}

export function cardsForHall(hall: KnowledgeHall | 'all'): readonly KnowledgeCard[] {
  return hall === 'all' ? KNOWLEDGE_CARDS : KNOWLEDGE_CARDS.filter(c => c.hall === hall);
}

export function cardForRadioSky(skyId: string): KnowledgeCard {
  const map: Record<string, string> = {
    sun: 'sci-shadow-length',
    cloud: 'idiom-bo-yun-jian-ri',
    rain: 'sci-cloud-to-rain',
    wind: 'sci-how-wind-blows',
  };
  return CARD_BY_ID[map[skyId] ?? 'emo-weather-name'] ?? KNOWLEDGE_CARDS[0];
}

// ===================== Mastery & Spaced-Review Session Engine =====================
export type CardProgress = {
  /** 0 = 未点亮, 1 = 刚认识(亮星), 2 = 记牢啦(盖朱红印) */
  level: 0 | 1 | 2;
  seen: number;
  streak: number;
  wrong: number;
  lastDay: string;
};

export type KnowledgeState = {
  version: 1;
  cards: Record<string, CardProgress>;
};

export function emptyKnowledgeState(): KnowledgeState {
  return { version: 1, cards: {} };
}

export function progressOf(state: KnowledgeState, id: string): CardProgress {
  return state.cards[id] ?? { level: 0, seen: 0, streak: 0, wrong: 0, lastDay: '' };
}

export function summarizeKnowledge(state: KnowledgeState) {
  let lit = 0;
  let mastered = 0;
  for (const card of KNOWLEDGE_CARDS) {
    const p = progressOf(state, card.id);
    if (p.level >= 1) lit++;
    if (p.level >= 2) mastered++;
  }
  return {
    total: KNOWLEDGE_CARDS.length,
    idiomTotal: IDIOM_CARDS.length,
    lit,
    mastered,
    percent: Math.round((lit / KNOWLEDGE_CARDS.length) * 100),
  };
}

/** Record exploring a non-idiom card (or reading a card in the Atlas) to light it up. */
export function markCardExplored(state: KnowledgeState, id: string, day: string): KnowledgeState {
  if (!CARD_BY_ID[id]) return state;
  const prev = progressOf(state, id);
  const nextSeen = prev.seen + 1;
  // Reading/exploring once lights level 1; revisiting on a later day or 2nd study promotes level 2.
  const nextLevel: 0 | 1 | 2 = prev.level === 2 ? 2 : (prev.level === 1 && prev.lastDay !== day) || nextSeen >= 3 ? 2 : 1;
  return {
    version: 1,
    cards: {
      ...state.cards,
      [id]: { ...prev, level: nextLevel, seen: nextSeen, lastDay: day },
    },
  };
}

/** Record an idiom movable-type press attempt. */
export function recordIdiomAttempt(
  state: KnowledgeState,
  id: string,
  correct: boolean,
  usedHint: boolean,
  day: string,
): { state: KnowledgeState; leveledUp: boolean; level: 0 | 1 | 2 } {
  if (!CARD_BY_ID[id]) return { state, leveledUp: false, level: 0 };
  const prev = progressOf(state, id);
  if (!correct) {
    const updated: CardProgress = {
      ...prev,
      wrong: prev.wrong + 1,
      streak: 0,
      lastDay: day,
    };
    return {
      state: { version: 1, cards: { ...state.cards, [id]: updated } },
      leveledUp: false,
      level: updated.level,
    };
  }
  const nextStreak = usedHint ? Math.max(1, prev.streak) : prev.streak + 1;
  const nextLevel: 0 | 1 | 2 = prev.level === 2 || (!usedHint && nextStreak >= 2) ? 2 : 1;
  const updated: CardProgress = {
    level: nextLevel,
    seen: prev.seen + 1,
    streak: nextStreak,
    wrong: Math.max(0, prev.wrong - 1),
    lastDay: day,
  };
  return {
    state: { version: 1, cards: { ...state.cards, [id]: updated } },
    leveledUp: nextLevel > prev.level,
    level: nextLevel,
  };
}

/** Deterministic light hash for stable tile shuffling without Math.random unpredictability. */
function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type TypeTile = {
  id: number;
  char: string;
  used: boolean;
};

export function createTileTray(card: KnowledgeCard, salt = 0): TypeTile[] {
  const pool = [...(card.chars ?? []), ...(card.distractors ?? [])];
  const indexed = pool.map((char, idx) => ({
    char,
    sortKey: hashSeed(`${card.id}:${salt}:${idx}:${char}`),
  }));
  indexed.sort((a, b) => a.sortKey - b.sortKey);
  return indexed.map((item, id) => ({ id, char: item.char, used: false }));
}

export type SessionItem = {
  card: KnowledgeCard;
  isReview: boolean;
};

/** Record answering an interactive Atlas 10-second parent-child mini-quiz. */
export function recordAtlasQuiz(
  state: KnowledgeState,
  id: string,
  correct: boolean,
  day: string,
): { state: KnowledgeState; leveledUp: boolean; level: 0 | 1 | 2 } {
  if (!CARD_BY_ID[id]) return { state, leveledUp: false, level: 0 };
  const prev = progressOf(state, id);
  if (!correct) {
    const updated: CardProgress = {
      ...prev,
      level: prev.level === 0 ? 1 : prev.level,
      seen: Math.max(1, prev.seen),
      wrong: prev.wrong + 1,
      lastDay: day,
    };
    return {
      state: { version: 1, cards: { ...state.cards, [id]: updated } },
      leveledUp: false,
      level: updated.level,
    };
  }
  const updated: CardProgress = {
    level: 2,
    seen: prev.seen + 1,
    streak: Math.max(1, prev.streak + 1),
    wrong: Math.max(0, prev.wrong - 1),
    lastDay: day,
  };
  return {
    state: { version: 1, cards: { ...state.cards, [id]: updated } },
    leveledUp: prev.level < 2,
    level: 2,
  };
}

/** Interleave idioms round-robin across the 4 thematic buckets so "全部主题" stays rich and varied. */
function interleaveThemes(cards: readonly KnowledgeCard[]): KnowledgeCard[] {
  const buckets = new Map<string, KnowledgeCard[]>();
  for (const c of cards) {
    const list = buckets.get(c.subtag) ?? [];
    list.push(c);
    buckets.set(c.subtag, list);
  }
  const groups = [...buckets.values()];
  const result: KnowledgeCard[] = [];
  let idx = 0;
  let added = true;
  while (added) {
    added = false;
    for (const g of groups) {
      if (idx < g.length) {
        result.push(g[idx]);
        added = true;
      }
    }
    idx++;
  }
  return result;
}

/** Build a 5-idiom session mixing due spaced-review cards + varied fresh cards. */
export function buildPressSession(
  state: KnowledgeState,
  options: { theme?: IdiomTheme; focusId?: string; today?: string; size?: number } = {},
): SessionItem[] {
  const { theme = '全部主题', focusId = '', today = '', size = 5 } = options;
  const rawPool = theme === '全部主题'
    ? interleaveThemes(IDIOM_CARDS)
    : IDIOM_CARDS.filter(c => c.subtag === theme);
  const picked: SessionItem[] = [];
  const usedIds = new Set<string>();

  if (focusId && CARD_BY_ID[focusId]?.hall === 'idiom') {
    const focus = CARD_BY_ID[focusId];
    picked.push({ card: focus, isReview: progressOf(state, focus.id).seen > 0 });
    usedIds.add(focus.id);
  }

  // 1) Genuine spaced-review candidates: cards missed earlier OR level-1 cards from a previous day.
  // Same-day clean level-1 cards wait until tomorrow so consecutive rounds surface fresh idioms!
  const dueReviewPool = rawPool
    .filter(c => !usedIds.has(c.id))
    .filter(c => {
      const p = progressOf(state, c.id);
      if (p.wrong > 0) return true;
      if (p.level === 1 && (!today || (p.lastDay !== '' && p.lastDay !== today))) return true;
      return false;
    })
    .sort((a, b) => {
      const pa = progressOf(state, a.id);
      const pb = progressOf(state, b.id);
      if (pb.wrong !== pa.wrong) return pb.wrong - pa.wrong;
      const aOlder = pa.lastDay && pa.lastDay !== today ? 1 : 0;
      const bOlder = pb.lastDay && pb.lastDay !== today ? 1 : 0;
      if (bOlder !== aOlder) return bOlder - aOlder;
      return pa.seen - pb.seen;
    });

  const maxReviews = Math.min(2, Math.max(0, size - picked.length - 1));
  for (const card of dueReviewPool.slice(0, maxReviews)) {
    picked.push({ card, isReview: true });
    usedIds.add(card.id);
  }

  // 2) Fresh unlit cards next (already theme-interleaved in "全部主题"!)
  const freshPool = rawPool.filter(c => !usedIds.has(c.id) && progressOf(state, c.id).level === 0);
  for (const card of freshPool) {
    if (picked.length >= size) break;
    picked.push({ card, isReview: false });
    usedIds.add(card.id);
  }

  // 3) Fallback once all fresh cards in pool are lit: same-day level-1 cards first, then least-seen mastered cards
  const remaining = rawPool
    .filter(c => !usedIds.has(c.id))
    .sort((a, b) => {
      const pa = progressOf(state, a.id);
      const pb = progressOf(state, b.id);
      if (pa.level !== pb.level) return pa.level - pb.level;
      return pa.seen - pb.seen;
    });
  for (const card of remaining) {
    if (picked.length >= size) break;
    picked.push({ card, isReview: true });
    usedIds.add(card.id);
  }

  return picked;
}
