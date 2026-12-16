#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate child-safe, cleaned, curriculum-ranked offline Chinese idiom bank
from the MIT-licensed pwxcoo/chinese-xinhua idiom dataset.

Outputs:
  - packages/family/idiom-lexicon-data.ts
  - packages/family/rights-lexicon.json
"""
import hashlib
import json
import os
import re
import sys

SRC_JSON = sys.argv[1] if len(sys.argv) > 1 else "/Users/johnsig/.gemini/antigravity/brain/87c55962-25cb-437a-9bc6-1a16926e8d1b/scratch/xinhua-idiom.json"
REPO_ROOT = "/Users/johnsig/github/one-day-lab-cms-review-queue"
OUT_TS = os.path.join(REPO_ROOT, "packages/family/idiom-lexicon-data.ts")
OUT_RIGHTS = os.path.join(REPO_ROOT, "packages/family/rights-lexicon.json")
TARGET_COUNT = 2000

# Strict child-safety filter covering violence, death, horror, adult/sexual,
# crime, substance, crude language, and severe political/corrupt themes.
UNSAFE_RE = re.compile(
    r"地狱|阎王|鬼怪|厉鬼|尸骨|白骨|僵尸|行尸走肉|骷髅|幽灵|冤魂|鬼魂|闹鬼|神鬼|"
    r"棺材|入棺|殉葬|殡|坟墓|掘墓|毒杀|谋杀|暗杀|杀害|屠杀|残杀|血腥|鲜血|流血|血债|血淋淋|"
    r"断气|自杀|自尽|轻生|上吊|投河|赴死|寻死|处死|死罪|绞刑|砍头|凌迟|酷刑|刑罚|拷打|鞭打|殴打|暴力|"
    r"奸淫|色情|嫖|娼|妓|纳妾|妻妾|宠妾|调戏|偷情|私通|通奸|男盗女娼|裸体|赤裸|春宫|烟花柳巷|勾栏|青楼|"
    r"赌博|赌场|酗酒|酒池肉林|贪污|受贿|行贿|腐败|贪赃|黑帮|土匪|强盗|抢劫|奸细|叛徒|反动|暴政|"
    r"奴隶|卑贱|轻贱|下流|无耻|肮脏|臭骂|诅咒|畜生|禽兽|猪狗|傻瓜|笨蛋|白痴|疯癫|残废|"
    r"太监|阉割|婚外|堕胎|流产|绝后|断子绝孙|灭门|满门抄斩|抄家|株连|斩草除根|惨绝人寰|罄竹难书|"
    r"杀人|杀妻|杀父|弑君|弑父|奸诈|阴毒|狠毒|毒辣|歹毒|恶毒|歹徒|妖魔|魔鬼|瘟疫|病入膏肓|垂死|苟延残喘|"
    r"生不如死|痛不欲生|肝肠寸断|绝望|惨死|横死|暴毙|冤死|屈死|替死|找死|送死|等死|怕死|贪生|"
    r"卖国|汉奸|亡国|丧权辱国|屈辱|凌辱|羞辱|欺辱|侮辱|糟蹋|蹂躏|摧残|迫害|折磨|虐待|奴役|剥削|压榨|草菅人命|"
    r"卖淫|纳贿|营私|结党|勾结|阿谀|谄媚|献媚|逢迎|官僚|昏君|暴君|奸臣|佞臣|宦官|权奸|"
    r"妃嫔|嫔妃|侍寝|洞房|新婚之夜|交媾|床笫|偷香|窃玉|寻花问柳|花天酒地|纸醉金迷|灯红酒绿|声色犬马|酒色|好色|贪色|美色|色欲|淫威|淫雨|淫词|秽|污秽|"
    r"屎|尿|屁|粪|吐痰|呕吐|恶心|反胃|巫婆|巫师|抽烟|鸦片|大烟|毒品|死人|亡命|丧命|毙命|丧生|送命|拼命厮杀|血战|杀戮|刽子手|屠夫|"
    r"娼妓|卖身|风尘|寡妇|私奔|苟合|奸情|情夫|情妇|二奶|小妾|姨太太|嫖客|窑子|赌徒|醉鬼|酒鬼|疯子|傻子|瞎子|瘸子|哑巴|聋子|"
    r"骂人|咒骂|辱骂|毒打|严刑|逼供|暗算|陷害|诬陷|栽赃|抢夺|掠夺|烧杀|奸杀|掳掠|奴才|狗腿子|走狗|鹰犬|毁谤|诽谤|"
    r"鬼神|殉|夫妇|夫妻|男女之情|恋情|相思|情意绵绵|恩爱|幽会|出轨|离婚|寡居|休妻|丧心|病狂|残忍|歌伶|舞伎|宴乐无度|荒淫|动武|死心|死了心|色狼|淫|"
    r"旷夫|怨女|糟糠|恶贯|跳梁小丑|处决|战死|杀敌|消灭|爱情专一|未婚配|凶魁|血刃|沥血|泣血|裹尸|马革"
)

UNSAFE_WORD_CHAR_RE = re.compile(r"[屠杀斩死尸血丧鬼魔狱毒刑匪贼盗淫赌嫖娼妓奸凶煞贱恶丑孽妖弑殉棺坟墓]")

# Already authored as rich Tier-1 story cards in knowledge-graph.ts
CORE_IDIOMS = {
    "未雨绸缪","和风细雨","拨云见日","晴空万里","春暖花开","一叶知秋","风和日丽","雨后春笋",
    "井底之蛙","盲人摸象","亡羊补牢","刻舟求剑","画蛇添足","狐假虎威","叶公好龙","水落石出",
    "立竿见影","一寸光阴","捕风捉影","举重若轻","权衡利弊","凿壁偷光","五光十色","绘声绘色",
    "水滴石穿","一举两得","寻根究底","将心比心","齐心协力","温故知新","如沐春风","妙笔生花",
}

# Hand-authored classic school idioms not present in xinhua-idiom.json
EXTRA_CURATED = [
    ("铁杵磨针", "tiě chǔ mó zhēn", "把粗铁棒慢慢磨成绣花针，比喻只要下功夫就能克服困难。", "方舆胜览", "勤学励志"),
    ("绿树成荫", "lǜ shù chéng yīn", "形容树木枝叶茂密，铺成一片清凉的树荫。", "", "山水四季"),
    ("大雪纷飞", "dà xuě fēn fēi", "形容冬日漫天雪花纷纷扬扬飘落的景象。", "", "自然天气"),
    ("瑞雪兆丰", "ruì xuě zhào fēng", "冬天下场好雪盖住麦苗、冻死害虫，预示来年大丰收。", "", "自然天气"),
    ("手不释卷", "shǒu bù shì juàn", "手里总舍不得放下书卷，形容非常勤奋爱读书。", "三国志", "勤学励志"),
    ("循序渐进", "xún xù jiàn jìn", "按先后顺序一步步深入学习，不急于求成。", "论语", "勤学励志"),
    ("实事求是", "shí shì qiú shì", "从实际情况出发，认真探究事物本来的规律。", "汉书", "生活哲理"),
    ("不耻下问", "bù chǐ xià wèn", "不把向学问或年纪比自己小的人请教当作难为情。", "论语", "勤学励志"),
    ("笨鸟先飞", "bèn niǎo xiān fēi", "比喻觉得自己起步慢，便提前努力争取赶上。", "元曲", "动物智慧"),
    ("知错就改", "zhī cuò jiù gǎi", "发现自己做错了事，立刻诚恳改正。", "", "生活哲理"),
    ("囊萤映雪", "náng yíng yìng xuě", "晋代车胤捉萤火虫照明、孙康借雪光读书，形容家境清贫却刻苦好学。", "晋书", "勤学励志"),
    ("持之以恒", "chí zhī yǐ héng", "长久地坚持下去，形容有恒心、不轻易放弃。", "曾国藩家书", "勤学励志"),
    ("山清水秀", "shān qīng shuǐ xiù", "形容青山碧水、风景清丽宜人的美好景象。", "宋史", "山水四季"),
    ("悬梁刺股", "xuán liáng cì gǔ", "古人克服困倦、专心研读的典故，比喻刻苦勤奋、发愤学习。", "战国策", "勤学励志"),
]

CURRICULUM_PRIORITY = set("""
画龙点睛 守株待兔 掩耳盗铃 自相矛盾 拔苗助长 愚公移山 精卫填海 夸父逐日
破釜沉舟 卧薪尝胆 负荆请罪 完璧归赵 三顾茅庐 草船借箭 闻鸡起舞 悬梁刺股
囊萤映雪 程门立雪 铁杵磨针 半途而废 持之以恒 专心致志 聚精会神 一丝不苟
全神贯注 冰雪聪明 春色满园 鸟语花香 山清水秀 绿树成荫 瓜熟蒂落 秋高气爽
大雪纷飞 滴水成冰 画饼充饥 望梅止渴 对牛弹琴 滥竽充数 南辕北辙 杯弓蛇影
惊弓之鸟 指鹿为马 胸有成竹 入木三分 高山流水 伯乐相马 一鸣惊人 纸上谈兵
四面楚歌 塞翁失马 杞人忧天 东施效颦 邯郸学步 坐井观天 鹤立鸡群 如鱼得水
虎头蛇尾 龙飞凤舞 马到成功 一帆风顺 井井有条 津津有味 欣欣向荣 勃勃生机
春光明媚 桃红柳绿 莺歌燕舞 草长莺飞 百花齐放 万紫千红 烈日炎炎 骄阳似火
硕果累累 五谷丰登 枫叶似火 天高云淡 冰天雪地 银装素裹 寒风刺骨 瑞雪兆丰
不耻下问 学而不厌 诲人不倦 废寝忘食 手不释卷 博览群书 韦编三绝 勤能补拙
笨鸟先飞 精益求精 循序渐进 融会贯通 举一反三 触类旁通 实事求是 刨根问底
集思广益 博采众长 虚怀若谷 谦虚谨慎 不骄不躁 脚踏实地 坚持不懈 锲而不舍
绳锯木断 聚沙成塔 集腋成裘 精诚所至 滴水穿石 百折不挠 自强不息 奋发图强
壮志凌云 志同道合 同舟共济 守望相助 患难与共 雪中送炭 助人为乐 乐善好施
拾金不昧 见义勇为 大公无私 舍己为人 尊老爱幼 诚实守信 一言九鼎 一诺千金
言行一致 表里如一 光明磊落 堂堂正正 冰清玉洁 两袖清风 知错就改 闻过则喜
善始善终 见贤思齐 择善而从 精忠报国 义不容辞 披星戴月 争分夺秒 分秒必争
日新月异 与日俱增 突飞猛进 蒸蒸日上 欣喜若狂 眉开眼笑 喜出望外 兴高采烈
手舞足蹈 欢天喜地 语重心长 娓娓道来 循循善诱 深入浅出 出口成章 才高八斗
学富五车 满腹经纶 博大精深 巧夺天工 栩栩如生 惟妙惟肖 美不胜收 琳琅满目
目不暇接 应接不暇 流连忘返 乐不思蜀 心旷神怡 赏心悦目 恍然大悟 茅塞顿开
豁然开朗 迎刃而解 游刃有余 得心应手 炉火纯青 登峰造极 水到渠成 功德圆满
名列前茅 出类拔萃 脱颖而出 独具匠心 别出心裁 推陈出新 标新立异 异想天开
天马行空 奇思妙想 独一无二 举世无双 无与伦比 寥寥无几 络绎不绝 车水马龙
人山人海 摩肩接踵 水泄不通 门庭若市 鸦雀无声 万籁俱寂 风平浪静 波澜壮阔
惊涛骇浪 排山倒海 气吞山河 浩浩荡荡 源远流长 历久弥新 千山万水 崇山峻岭
悬崖峭壁 奇峰罗列 峰回路转 柳暗花明 世外桃源 曲径通幽 湖光山色 水天一色
霞光万道 朝气蓬勃 意气风发 精神抖擞 容光焕发 神采奕奕 神采飞扬 生龙活虎
活蹦乱跳 伶牙俐齿 能说会道 妙语连珠 谈笑风生 高瞻远瞩 深谋远虑 运筹帷幄
决胜千里 足智多谋 神机妙算 料事如神 眉飞色舞 喜气洋洋 满面春风 和蔼可亲
平易近人 彬彬有礼 落落大方 温文尔雅 大方得体 心平气和 泰然自若 从容不迫
镇定自若 临危不惧 处变不惊 井然有序 秩序井然 有条不紊 错落有致 别具一格
焕然一新 锦上添花 花好月圆 团团圆圆 其乐融融 欢聚一堂 载歌载舞 张灯结彩
知难而进 迎难而上 勇往直前 一往无前 齐头并进 力争上游 争先恐后 后来居上
大公无私 任劳任怨 兢兢业业 恪尽职守 埋头苦干 精雕细琢 慢工细活 熟能生巧
水落石出 见微知著 集腋成裘 开源节流 居安思危 防微杜渐 扬长避短 取长补短
""".split())

THEME_NAMES = ["自然天气", "动物智慧", "光影物理", "生活哲理", "勤学励志", "山水四季", "团结友爱", "寓言典故"]
THEME_INDEX = {name: i for i, name in enumerate(THEME_NAMES)}

THEME_WORD_RULES = [
    ("自然天气", re.compile(r"[风雨云雾雷电雪霜冰晴霞虹月星阳寒暖露潮浪涛]")),
    ("动物智慧", re.compile(r"[龙虎马牛羊鸡犬狗兔蛇鸟鹰鹤燕莺雀鹊鸿雁鹅鸭鱼蛙龟蝉蝶蜂蚁虫兽狐狼狮象鹿熊猫凤鹏]")),
    ("光影物理", re.compile(r"[光影镜彩舟船秤衡针弓箭声响铁石火金玉水]")),
    ("山水四季", re.compile(r"[春夏秋冬山峰岭川河江湖溪泉林树花草叶竹松柏梅兰菊桃柳荷园田果景]")),
    ("勤学励志", re.compile(r"[学书读笔墨纸砚文诗画艺才智慧思悟勤恒志坚毅勇进成师问研精专巧谋略]")),
    ("团结友爱", re.compile(r"[心情爱友善仁义礼信诚忠孝敬谦让和睦同共齐协合助帮乐喜笑欢暖亲朋伴群]")),
]

CLASSIC_BOOKS = {
    "诗经","论语","孟子","庄子","战国策","史记","汉书","礼记","左传","吕氏春秋",
    "韩非子","淮南子","列子","世说新语","三国演义","西游记","红楼梦","晋书","后汉书",
    "南史","北史","唐书","宋史","国语","晏子春秋","说苑","新序","易经","尚书","老子",
    "荀子","墨子","孙子","资治通鉴","历代名画记","三国志","水浒传","文心雕龙","周易",
}

def is_gb2312_l1(ch):
    try:
        b = ch.encode("gb2312")
        return len(b) == 2 and (16 <= (b[0] - 0xA0) <= 55)
    except Exception:
        return False

def is_gb2312_any(ch):
    try:
        b = ch.encode("gb2312")
        return len(b) == 2 and (16 <= (b[0] - 0xA0) <= 87)
    except Exception:
        return False

def classify_theme(w, exp, der):
    for name, rx in THEME_WORD_RULES:
        if rx.search(w):
            return name
    if re.search(r"寓言|战国策|庄子|韩非子|吕氏春秋|史记|三国|列子|孟子", der):
        return "寓言典故"
    for name, rx in THEME_WORD_RULES[:4]:
        if rx.search(exp):
            return name
    return "生活哲理"

def clean_explanation(word, raw_exp):
    exp = re.sub(r"\s+", "", raw_exp).strip()
    exp = exp.replace("◇", "。").replace("①", "").replace("②", "").replace("③", "").replace("的的", "的")
    exp = exp.replace("|", "，").replace("\n", "")
    if exp.count("”") > exp.count("“"): exp = exp.replace("”", "")
    if exp.count("’") > exp.count("‘"): exp = exp.replace("’", "")
    sents = [s.strip() for s in re.split(r"[。；]", exp) if s.strip()]
    good = []
    for s in sents:
        if re.match(r"^(同|亦作|见|参见)[\u4e00-\u9fff]{3,5}$", s):
            continue
        if len(s) <= 12 and (s[0] in word) and not re.match(r"^(比喻|形容|指|原指|本指|用来|多指|表示)", s):
            if len(sents) > 1:
                continue
        if "无义" in s or "助词" in s:
            continue
        good.append(s)
    if not good:
        good = sents
    summary = [s for s in good if re.match(r"^(常用来|多用来|用来|比喻|形容|指|原指|本指|多指|表示|意为)", s)]
    chosen = summary[0] if summary else good[0]
    if len(chosen) < 12 and len(good) > 1:
        for s in good:
            if s != chosen and len(chosen) + len(s) + 1 <= 36:
                chosen = chosen + "。" + s
                break
    if len(chosen) > 36:
        parts = chosen.split("，")
        acc = ""
        for p in parts:
            if not acc:
                acc = p
            elif len(acc) + len(p) + 1 <= 35:
                acc += "，" + p
            else:
                break
        chosen = acc if len(acc) >= 10 else chosen[:35] + "…"
    if chosen and chosen[-1] not in "。！？…":
        chosen += "。"
    return chosen

def extract_book(der):
    if not der or der == "无":
        return ""
    m = re.search(r"《([^》]{1,12})》", der)
    if m:
        return m.group(1).split("·")[0].replace("|", "")
    return ""

def main():
    raw_bytes = open(SRC_JSON, "rb").read()
    src_sha = hashlib.sha256(raw_bytes).hexdigest()
    data = json.loads(raw_bytes.decode("utf-8"))

    pool = {}
    # 1. Seed hand-curated missing school classics first
    for w, py, exp, book, theme in EXTRA_CURATED:
        if w not in CORE_IDIOMS:
            pool[w] = {"w": w, "py": py, "exp": exp, "book": book, "theme": theme, "score": 150}

    # 2. Extract clean, child-safe, modern-usage verified 4-char idioms from MIT chinese-xinhua
    for d in data:
        w = (d.get("word") or "").strip()
        if w in CORE_IDIOMS or w in pool:
            continue
        if not re.fullmatch(r"[\u4e00-\u9fff]{4}", w):
            continue
        in_priority = w in CURRICULUM_PRIORITY
        if not in_priority and not all(is_gb2312_l1(c) for c in w):
            continue
        if in_priority and not all(is_gb2312_any(c) for c in w):
            continue
        py = re.sub(r"\s+", " ", (d.get("pinyin") or "").strip())
        if py.count(" ") != 3 or "|" in py:
            continue
        raw_exp = (d.get("explanation") or "").strip()
        der = (d.get("derivation") or "").strip()
        ex = (d.get("example") or "").strip()
        if len(raw_exp) < 6:
            continue
        if re.match(r"^(见|同|亦作|参见|犹言|犹|即|亦称|亦说)", raw_exp):
            continue
        if re.search(r"(同|亦作)“?[\u4e00-\u9fff]{4}", raw_exp):
            continue
        if not in_priority and (UNSAFE_WORD_CHAR_RE.search(w) or UNSAFE_RE.search(w) or UNSAFE_RE.search(raw_exp) or UNSAFE_RE.search(der)):
            continue
        exp = clean_explanation(w, raw_exp)
        if len(exp) < 8:
            continue
        ex_uses_word = bool(ex and ex != "无" and (w in ex or "★" in ex))
        if not in_priority and not ex_uses_word:
            continue
        book = extract_book(der)
        score = 0
        if in_priority:
            score += 100
        if ex_uses_word:
            score += 10
        if book in CLASSIC_BOOKS:
            score += 5
        elif book:
            score += 2
        if re.match(r"^(比喻|形容|指|原指|本指)", exp):
            score += 3
        if 12 <= len(exp) <= 34:
            score += 2
        theme = classify_theme(w, exp, der)
        pool[w] = {"w": w, "py": py, "exp": exp, "book": book, "theme": theme, "score": score}

    ranked = sorted(pool.values(), key=lambda x: (-x["score"], len(x["exp"]), x["w"]))
    selected = ranked[:TARGET_COUNT]

    # Build compact book table
    books = sorted({x["book"] for x in selected if x["book"]})
    book_map = {b: i for i, b in enumerate(books)}

    lines = [
        f"{x['w']}|{x['py']}|{x['exp']}|{book_map.get(x['book'], '')}|{THEME_INDEX[x['theme']]}"
        for x in selected
    ]
    raw_blob = "\n".join(lines)
    books_blob = "|".join(books)

    ts_content = (
        "// Auto-generated offline child-safe Chinese Idiom Lexicon (2,000 graded 4-char idioms).\n"
        "// Upstream source: pwxcoo/chinese-xinhua (MIT License) + curated K-12 supplements.\n"
        "// Strictly filtered for child safety, standard 4-char Mandarin, and clean modern definitions.\n"
        "// Regenerate with: python3 scripts/generate-idiom-lexicon.py\n\n"
        f"export const LEXICON_THEMES = {json.dumps(THEME_NAMES, ensure_ascii=False)} as const;\n"
        f"export const LEXICON_BOOKS = {json.dumps(books_blob, ensure_ascii=False)};\n"
        f"export const LEXICON_RAW = {json.dumps(raw_blob, ensure_ascii=False)};\n"
    )
    with open(OUT_TS, "w", encoding="utf-8") as f:
        f.write(ts_content)

    rights = {
        "name": "offline-chinese-idiom-lexicon",
        "count": len(selected),
        "upstream": {
            "repo": "https://github.com/pwxcoo/chinese-xinhua",
            "license": "MIT",
            "copyright": "Copyright (c) 2018 PWXCOO",
            "sourceFile": "data/idiom.json",
            "sourceSha256": src_sha,
        },
        "filtering": {
            "pureFourCharHanzi": True,
            "childSafetyFiltered": True,
            "circularStubsExcluded": True,
            "humanApprovalRequiredBeforeProduction": True,
        },
        "generatedSha256": hashlib.sha256(ts_content.encode("utf-8")).hexdigest(),
    }
    with open(OUT_RIGHTS, "w", encoding="utf-8") as f:
        json.dump(rights, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # Verify 60-idiom elementary/middle-school checklist coverage
    all_words = CORE_IDIOMS | {x["w"] for x in selected}
    checklist = [
        "画龙点睛","守株待兔","掩耳盗铃","自相矛盾","拔苗助长","愚公移山","精卫填海","夸父逐日",
        "破釜沉舟","卧薪尝胆","负荆请罪","完璧归赵","三顾茅庐","草船借箭","闻鸡起舞","悬梁刺股",
        "囊萤映雪","程门立雪","铁杵磨针","半途而废","持之以恒","专心致志","聚精会神","一丝不苟",
        "全神贯注","冰雪聪明","春色满园","鸟语花香","山清水秀","绿树成荫","瓜熟蒂落","秋高气爽",
        "大雪纷飞","滴水成冰","画饼充饥","望梅止渴","对牛弹琴","滥竽充数","南辕北辙","杯弓蛇影",
        "惊弓之鸟","指鹿为马","胸有成竹","入木三分","高山流水","伯乐相马","一鸣惊人","纸上谈兵",
        "四面楚歌","塞翁失马","杞人忧天","东施效颦","邯郸学步","坐井观天","鹤立鸡群","如鱼得水",
        "虎头蛇尾","龙飞凤舞","马到成功","一帆风顺",
    ]
    missing = [w for w in checklist if w not in all_words]
    themes_dist = {}
    for x in selected:
        themes_dist[x["theme"]] = themes_dist.get(x["theme"], 0) + 1
    print(f"Generated {len(selected)} extended idioms -> {OUT_TS} ({os.path.getsize(OUT_TS)/1024:.1f} KB)")
    print(f"Themes: {themes_dist}")
    print(f"60-idiom K-12 checklist coverage: {len(checklist)-len(missing)}/{len(checklist)} missing={missing}")

if __name__ == "__main__":
    main()
