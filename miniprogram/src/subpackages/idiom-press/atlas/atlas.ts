import {
  cardsForHall,
  getCard,
  KNOWLEDGE_CARDS,
  KNOWLEDGE_HALLS,
  pickCalmRecommendations,
  progressiveAtlasCards,
  progressOf,
  searchKnowledge,
  summarizeKnowledge,
  type KnowledgeCard,
  type KnowledgeHall,
} from '../../../../../packages/family/knowledge-graph.ts';
import { idiomPressUrl, readState } from '../../../lib/family-runtime.ts';
import {
  exploreKnowledgeCard,
  hallIconFor,
  hallNameFor,
  hallShortFor,
  readKnowledgeState,
  submitAtlasQuiz,
} from '../progress.ts';

type SatelliteNode = {
  id: string;
  title: string;
  shortTitle: string;
  hall: KnowledgeHall;
  hallShort: string;
  reason: string;
  level: 0 | 1 | 2;
  posClass: string;
};

type GridCardView = {
  id: string;
  title: string;
  hall: KnowledgeHall;
  hallShort: string;
  subtag: string;
  level: 0 | 1 | 2;
  active: boolean;
};

const SHORT_NODE_LABELS: Record<string, string> = {
  '云是怎么变成雨的？': '云怎么变雨',
  '为什么中午影子最短？': '中午影子短',
  '杠杆为什么能省力？': '杠杆省力原理',
  '彩虹为什么有七种颜色？': '彩虹七种颜色',
  '风是怎么吹起来的？': '风怎么吹起来',
  '蝙蝠黑夜为什么不撞墙？': '蝙蝠夜飞不撞',
  '小猫的胡须有什么用？': '小猫胡须妙用',
  '冰为什么会浮在水面上？': '冰为什么浮水',
  '白天和黑夜是怎么来的？': '昼夜怎么来的',
  '大树不吃饭怎么长大？': '大树怎么长大',
  '为什么先见闪电再听雷声？': '先见闪电后雷',
  '磁铁为什么同极相斥？': '磁铁同极相斥',
  '为什么会有春夏秋冬？': '四季怎么形成',
  '候鸟冬天为什么要南飞？': '候鸟为什么南飞',
  '活字印刷：毕昇的泥字块': '毕昇活字印刷',
  '古人怎样用日晷看时间？': '古人日晷计时',
  '二十四节气 · 谷雨': '节气 · 谷雨',
  '二十四节气 · 立春咬春': '节气 · 立春',
  '曹冲称象 · 等量代换': '曹冲称象',
  '杆秤上的“定盘星”': '杆秤定盘星',
  '指南针：古人的司南勺': '古代司南勺',
  '蔡伦造纸：树皮变书页': '蔡伦造纸术',
  '中秋赏月与月相变化': '中秋与月相',
  '给情绪起个天气名': '情绪天气名',
  '先接住感受，再聊办法': '先接住感受',
  '轮流当主播与听众': '轮流当主播',
  '生气时数三下吹泡泡': '吹泡泡降温',
  '怕做错时迈出第一小步': '迈出第一小步',
};

function shortTitleOf(title: string): string {
  if (SHORT_NODE_LABELS[title]) return SHORT_NODE_LABELS[title];
  const clean = title.replace(/[？?]$/, '');
  return clean.length > 6 ? clean.slice(0, 6) + '…' : clean;
}

Page({
  data: {
    large: false,
    halls: [{ id: 'all', shortName: '全部' }, ...KNOWLEDGE_HALLS.map(h => ({ id: h.id, shortName: h.shortName }))],
    selectedHall: 'all' as KnowledgeHall | 'all',
    summary: {
      total: 2060,
      idiomTotal: 2032,
      lit: 0,
      mastered: 0,
      percent: 0,
      milestone: { stage: 1, name: '启蒙星图', target: 20, stagePercent: 0 },
    },
    focusCard: null as KnowledgeCard | null,
    focusHallName: '',
    focusIcon: '',
    focusLevel: 0 as 0 | 1 | 2,
    quizPicked: -1,
    quizStatus: '' as '' | 'correct' | 'retry',
    quizFeedback: '',
    satellites: [] as SatelliteNode[],
    searchQuery: '',
    unlitQuota: 6,
    litInHall: 0,
    unlitShown: 0,
    remainingUnlit: 0,
    gridCards: [] as GridCardView[],
  },

  onLoad(q: Record<string, string | undefined> = {}) {
    const state = readState();
    const hall = q.hall && ['idiom', 'science', 'culture', 'emotion'].includes(q.hall)
      ? (q.hall as KnowledgeHall)
      : 'all';
    const rawId = q.id ?? '';
    const resolved = rawId ? getCard(rawId) : null;
    const focusId = resolved ? resolved.id : KNOWLEDGE_CARDS[0].id;
    this.setData({ large: state.large, selectedHall: hall });
    this.focusNode(focusId, !!resolved);
  },

  onShow() {
    const state = readState();
    const focusId = this.data.focusCard?.id ?? KNOWLEDGE_CARDS[0].id;
    this.setData({ large: state.large });
    this.renderAll(focusId);
  },

  focusNode(id: string, recordExplore = true) {
    const card = getCard(id);
    if (!card) return;
    if (recordExplore) exploreKnowledgeCard(card.id);
    this.renderAll(card.id);
  },

  renderAll(focusId: string) {
    const kState = readKnowledgeState();
    const card = getCard(focusId) ?? KNOWLEDGE_CARDS[0];
    const focusProgress = progressOf(kState, card.id);
    const posClasses = ['sat-tl', 'sat-tr'];
    // Keep constellation web calm & uncluttered: at most 2 connected stars
    const satellites: SatelliteNode[] = pickCalmRecommendations(card, kState, 2).map((item, idx) => ({
      id: item.card.id,
      title: item.card.title,
      shortTitle: shortTitleOf(item.card.title),
      hall: item.card.hall,
      hallShort: hallShortFor(item.card.hall),
      reason: item.reason,
      level: item.level,
      posClass: posClasses[idx] ?? 'sat-tr',
    }));

    const query = this.data.searchQuery.trim();
    let visibleList: KnowledgeCard[];
    let litInHall = 0;
    let unlitShown = 0;
    let remainingUnlit = 0;
    if (query) {
      visibleList = searchKnowledge(query, this.data.selectedHall, 12);
    } else {
      const prog = progressiveAtlasCards(this.data.selectedHall, kState, this.data.unlitQuota);
      visibleList = [...prog.litCards, ...prog.unlitCards];
      litInHall = prog.litInHall;
      unlitShown = prog.unlitCards.length;
      remainingUnlit = prog.remainingUnlit;
    }

    const gridCards: GridCardView[] = visibleList.map(item => ({
      id: item.id,
      title: item.title,
      hall: item.hall,
      hallShort: hallShortFor(item.hall),
      subtag: item.subtag,
      level: progressOf(kState, item.id).level,
      active: item.id === card.id,
    }));

    const cardChanged = this.data.focusCard?.id !== card.id;
    this.setData({
      summary: summarizeKnowledge(kState),
      focusCard: card,
      focusHallName: hallNameFor(card.hall),
      focusIcon: hallIconFor(card.hall, card.radioSky),
      focusLevel: focusProgress.level,
      ...(cardChanged ? { quizPicked: -1, quizStatus: '' as '' | 'correct' | 'retry', quizFeedback: '' } : {}),
      satellites,
      litInHall,
      unlitShown,
      remainingUnlit,
      gridCards,
    });
  },

  onSearchInput(e: WechatMiniprogram.Input) {
    const val = String(e.detail?.value ?? '');
    this.setData({ searchQuery: val });
    const focusId = this.data.focusCard?.id ?? KNOWLEDGE_CARDS[0].id;
    this.renderAll(focusId);
  },

  clearSearch() {
    if (!this.data.searchQuery) return;
    this.setData({ searchQuery: '' });
    const focusId = this.data.focusCard?.id ?? KNOWLEDGE_CARDS[0].id;
    this.renderAll(focusId);
  },

  revealMoreUnlit() {
    this.setData({ unlitQuota: this.data.unlitQuota + 8 });
    const focusId = this.data.focusCard?.id ?? KNOWLEDGE_CARDS[0].id;
    this.renderAll(focusId);
  },

  answerQuiz(e: WechatMiniprogram.TouchEvent) {
    const card = this.data.focusCard;
    if (!card?.quiz) return;
    const picked = Number(e.currentTarget.dataset.index);
    if (picked !== 0 && picked !== 1) return;
    const ok = picked === card.quiz.answerIndex;
    const res = submitAtlasQuiz(card.id, ok);
    try { wx.vibrateShort({ type: ok ? 'medium' : 'light' }); } catch { /* ignore */ }
    this.setData({
      quizPicked: picked,
      quizStatus: ok ? 'correct' : 'retry',
      quizFeedback: ok ? card.quiz.praise : card.quiz.gentleHint,
      focusLevel: res.level,
      summary: res.summary,
    });
    this.renderAll(card.id);
  },

  selectHall(e: WechatMiniprogram.TouchEvent) {
    const hall = (e.currentTarget.dataset.hall ?? 'all') as KnowledgeHall | 'all';
    if (hall === this.data.selectedHall) return;
    this.setData({ selectedHall: hall, unlitQuota: 6 });
    const list = cardsForHall(hall);
    const currentInHall = list.some(c => c.id === this.data.focusCard?.id);
    this.renderAll(currentInHall && this.data.focusCard ? this.data.focusCard.id : list[0].id);
  },

  tapNode(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset.id ?? '');
    if (!id) return;
    this.focusNode(id, true);
    try { wx.pageScrollTo({ scrollTop: 110, duration: 180 }); } catch { /* ignore */ }
  },

  practiceFocusIdiom() {
    const card = this.data.focusCard;
    if (!card || card.hall !== 'idiom') return;
    wx.navigateTo({ url: `${idiomPressUrl}?id=${encodeURIComponent(card.id)}` });
  },

  openMoodRadio() {
    wx.navigateTo({ url: '/pages/family-team/family-team?activity=radio' });
  },

  openIdiomWorkshop() {
    wx.navigateTo({ url: idiomPressUrl });
  },
});
