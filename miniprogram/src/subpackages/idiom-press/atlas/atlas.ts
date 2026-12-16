import {
  cardsForHall,
  getCard,
  KNOWLEDGE_CARDS,
  KNOWLEDGE_HALLS,
  progressOf,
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
  '活字印刷：毕昇的泥字块': '毕昇活字印刷',
  '古人怎样用日晷看时间？': '古人日晷计时',
  '二十四节气 · 谷雨': '节气 · 谷雨',
  '曹冲称象 · 等量代换': '曹冲称象',
  '杆秤上的“定盘星”': '杆秤定盘星',
  '给情绪起个天气名': '情绪天气名',
  '先接住感受，再聊办法': '先接住感受',
  '轮流当主播与听众': '轮流当主播',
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
    summary: { total: 48, idiomTotal: 32, lit: 0, mastered: 0, percent: 0 },
    focusCard: null as KnowledgeCard | null,
    focusHallName: '',
    focusIcon: '',
    focusLevel: 0 as 0 | 1 | 2,
    quizPicked: -1,
    quizStatus: '' as '' | 'correct' | 'retry',
    quizFeedback: '',
    satellites: [] as SatelliteNode[],
    gridCards: [] as GridCardView[],
  },

  onLoad(q: Record<string, string | undefined> = {}) {
    const state = readState();
    const hall = q.hall && ['idiom', 'science', 'culture', 'emotion'].includes(q.hall)
      ? (q.hall as KnowledgeHall)
      : 'all';
    const focusId = q.id && getCard(q.id) ? q.id : KNOWLEDGE_CARDS[0].id;
    this.setData({ large: state.large, selectedHall: hall });
    this.focusNode(focusId, !!q.id);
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
    const posClasses = ['sat-tl', 'sat-tr', 'sat-bottom'];
    const satellites: SatelliteNode[] = card.related
      .slice(0, 3)
      .map((link, idx) => {
        const target = getCard(link.id);
        if (!target) return null;
        return {
          id: target.id,
          title: target.title,
          shortTitle: shortTitleOf(target.title),
          hall: target.hall,
          hallShort: hallShortFor(target.hall),
          reason: link.reason,
          posClass: posClasses[idx] ?? 'sat-bottom',
        };
      })
      .filter((n): n is SatelliteNode => n !== null);

    const list = cardsForHall(this.data.selectedHall);
    const gridCards: GridCardView[] = list.map(item => ({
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
      gridCards,
    });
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
    this.setData({ selectedHall: hall });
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
