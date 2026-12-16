import {
  buildPressSession,
  createTileTray,
  IDIOM_THEMES,
  pickCalmRecommendations,
  summarizeKnowledge,
  type IdiomTheme,
  type KnowledgeCard,
  type KnowledgeHall,
  type KnowledgeState,
  type SessionItem,
  type TypeTile,
} from '../../../../../packages/family/knowledge-graph.ts';
import { knowledgeAtlasUrl, readState } from '../../../lib/family-runtime.ts';
import {
  hallIconFor,
  hallNameFor,
  localDayStamp,
  readKnowledgeState,
  submitIdiomAttempt,
} from '../progress.ts';

type SlotView = {
  index: number;
  tileId: number | null;
  char: string;
  wrong: boolean;
  hinted: boolean;
};

type RelatedCardView = {
  id: string;
  hall: KnowledgeHall;
  hallName: string;
  title: string;
  reason: string;
  icon: string;
  isIdiom: boolean;
};

type SealRecord = {
  id: string;
  title: string;
  c0: string;
  c1: string;
  c2: string;
  c3: string;
  mastered: boolean;
};

function emptySlots(): SlotView[] {
  return [0, 1, 2, 3].map(index => ({ index, tileId: null, char: '', wrong: false, hinted: false }));
}

function mapRelated(card: KnowledgeCard, kState: KnowledgeState): RelatedCardView[] {
  // Keep post-stamp recommendation calm and focused: at most 1 curated next discovery.
  return pickCalmRecommendations(card, kState, 1).map(({ card: target, reason }) => ({
    id: target.id,
    hall: target.hall,
    hallName: hallNameFor(target.hall),
    title: target.title,
    reason,
    icon: hallIconFor(target.hall, target.radioSky),
    isIdiom: target.hall === 'idiom',
  }));
}

Page({
  _session: [] as SessionItem[],
  _focusId: '',
  _audio: null as WechatMiniprogram.InnerAudioContext | null,
  data: {
    large: false,
    soundOn: false,
    themes: IDIOM_THEMES,
    theme: '全部主题' as IdiomTheme,
    phase: 'press' as 'press' | 'stamped' | 'summary',
    stepIndex: 0,
    totalSteps: 5,
    isReview: false,
    card: null as KnowledgeCard | null,
    sealChars: ['', '', '', ''] as string[],
    slots: emptySlots(),
    tiles: [] as TypeTile[],
    filledCount: 0,
    usedHint: false,
    feedback: '',
    shake: false,
    stampLevel: 1 as 0 | 1 | 2,
    leveledUp: false,
    relatedCards: [] as RelatedCardView[],
    collectedSeals: [] as SealRecord[],
    summary: {
      total: 2060,
      idiomTotal: 2032,
      lit: 0,
      mastered: 0,
      percent: 0,
      milestone: { stage: 1, name: '启蒙星图', target: 20, stagePercent: 0 },
    },
  },

  onLoad(q: Record<string, string | undefined> = {}) {
    const state = readState();
    const decode = (v?: string) => {
      if (!v) return '';
      try { return decodeURIComponent(v); } catch { return v; }
    };
    const decodedTheme = decode(q.theme);
    const rawTheme = decodedTheme && (IDIOM_THEMES as readonly string[]).includes(decodedTheme)
      ? (decodedTheme as IdiomTheme)
      : '全部主题';
    this._focusId = decode(q.id);
    this.setData({ large: state.large, soundOn: state.soundEnabled, theme: rawTheme });
    this.startSession(rawTheme, this._focusId);
  },

  onShow() {
    const state = readState();
    const kState = readKnowledgeState();
    this.setData({ large: state.large, summary: summarizeKnowledge(kState) });
  },

  onUnload() {
    try { this._audio?.destroy(); } catch { /* ignore */ }
    this._audio = null;
  },

  playCue(kind: 'tap' | 'stamp' | 'wrong') {
    if (!this.data.soundOn) return;
    try {
      this._audio ??= wx.createInnerAudioContext();
      this._audio.stop();
      this._audio.src = kind === 'stamp'
        ? '/assets/family-audio/melody.wav'
        : kind === 'wrong'
          ? '/assets/family-audio/clap.wav'
          : '/assets/family-audio/wave.wav';
      this._audio.play();
    } catch { /* audio optional */ }
  },

  toggleSound() {
    const soundOn = !this.data.soundOn;
    this.setData({ soundOn });
    if (soundOn) this.playCue('tap');
  },

  startSession(theme: IdiomTheme, focusId = '') {
    const kState = readKnowledgeState();
    const items = buildPressSession(kState, { theme, focusId, today: localDayStamp(), size: 5 });
    this._session = items;
    this.setData({
      theme,
      collectedSeals: [],
      summary: summarizeKnowledge(kState),
    });
    this.loadStep(0);
  },

  selectTheme(e: WechatMiniprogram.TouchEvent) {
    const next = e.currentTarget.dataset.theme as IdiomTheme;
    if (!next || next === this.data.theme) return;
    this.playCue('tap');
    this.startSession(next, '');
  },

  loadStep(index: number) {
    const item = this._session[index];
    if (!item) return;
    const card = item.card;
    const chars = card.chars ?? ['', '', '', ''];
    this.setData({
      phase: 'press',
      stepIndex: index,
      totalSteps: this._session.length,
      isReview: item.isReview,
      card,
      sealChars: [...chars],
      slots: emptySlots(),
      tiles: createTileTray(card, index + 1),
      filledCount: 0,
      usedHint: false,
      feedback: '',
      shake: false,
      relatedCards: mapRelated(card, readKnowledgeState()),
    });
    try { wx.pageScrollTo({ scrollTop: 0, duration: 0 }); } catch { /* ignore */ }
  },

  tapTile(e: WechatMiniprogram.TouchEvent) {
    if (this.data.phase !== 'press') return;
    const tileId = Number(e.currentTarget.dataset.id);
    const tile = this.data.tiles.find(t => t.id === tileId);
    if (!tile || tile.used) return;
    const emptyIdx = this.data.slots.findIndex(s => s.tileId === null);
    if (emptyIdx === -1) return;
    const slots = this.data.slots.map((s, idx) =>
      idx === emptyIdx ? { ...s, tileId: tile.id, char: tile.char, wrong: false } : { ...s, wrong: false },
    );
    const tiles = this.data.tiles.map(t => (t.id === tile.id ? { ...t, used: true } : t));
    this.playCue('tap');
    this.setData({
      slots,
      tiles,
      filledCount: slots.filter(s => s.tileId !== null).length,
      feedback: '',
      shake: false,
    });
  },

  tapSlot(e: WechatMiniprogram.TouchEvent) {
    if (this.data.phase !== 'press') return;
    const index = Number(e.currentTarget.dataset.index);
    const slot = this.data.slots[index];
    if (!slot || slot.tileId === null) return;
    const releasedId = slot.tileId;
    const slots = this.data.slots.map((s, idx) =>
      idx === index ? { index: idx, tileId: null, char: '', wrong: false, hinted: false } : { ...s, wrong: false },
    );
    const tiles = this.data.tiles.map(t => (t.id === releasedId ? { ...t, used: false } : t));
    this.playCue('tap');
    this.setData({
      slots,
      tiles,
      filledCount: slots.filter(s => s.tileId !== null).length,
      feedback: '',
      shake: false,
    });
  },

  clearSlots() {
    if (this.data.phase !== 'press' || this.data.filledCount === 0) return;
    const tiles = this.data.tiles.map(t => ({ ...t, used: false }));
    this.playCue('tap');
    this.setData({
      slots: emptySlots(),
      tiles,
      filledCount: 0,
      feedback: '',
      shake: false,
    });
  },

  useHint() {
    if (this.data.phase !== 'press' || !this.data.card?.chars) return;
    const targetChars = this.data.card.chars;
    // Find first slot that is either empty or has the wrong character
    const targetIdx = this.data.slots.findIndex((s, i) => s.char !== targetChars[i]);
    if (targetIdx === -1) return;
    const wantedChar = targetChars[targetIdx];
    let slots = [...this.data.slots];
    let tiles = [...this.data.tiles];

    // Release current tile occupying targetIdx if any
    const occupying = slots[targetIdx].tileId;
    if (occupying !== null) {
      tiles = tiles.map(t => (t.id === occupying ? { ...t, used: false } : t));
      slots[targetIdx] = { index: targetIdx, tileId: null, char: '', wrong: false, hinted: false };
    }

    // Find an unused tile matching wantedChar (or pull it from a wrong slot)
    let tile = tiles.find(t => !t.used && t.char === wantedChar);
    if (!tile) {
      const wrongSlot = slots.find((s, idx) => idx !== targetIdx && s.char === wantedChar && s.char !== targetChars[idx]);
      if (wrongSlot && wrongSlot.tileId !== null) {
        const pullId = wrongSlot.tileId;
        slots = slots.map(s => (s.index === wrongSlot.index ? { index: s.index, tileId: null, char: '', wrong: false, hinted: false } : s));
        tiles = tiles.map(t => (t.id === pullId ? { ...t, used: false } : t));
        tile = tiles.find(t => t.id === pullId);
      }
    }
    if (!tile) return;

    slots = slots.map((s, idx) =>
      idx === targetIdx ? { index: idx, tileId: tile!.id, char: tile!.char, wrong: false, hinted: true } : s,
    );
    tiles = tiles.map(t => (t.id === tile!.id ? { ...t, used: true } : t));
    this.playCue('tap');
    this.setData({
      slots,
      tiles,
      filledCount: slots.filter(s => s.tileId !== null).length,
      usedHint: true,
      feedback: `已帮你把第 ${targetIdx + 1} 个木活字「${wantedChar}」放入印槽`,
      shake: false,
    });
  },

  stampIdiom() {
    if (this.data.phase !== 'press' || !this.data.card?.chars || this.data.filledCount < 4) return;
    const targetChars = this.data.card.chars;
    const wrongIndexes: number[] = [];
    const checkedSlots = this.data.slots.map((s, idx) => {
      const ok = s.char === targetChars[idx];
      if (!ok) wrongIndexes.push(idx);
      return { ...s, wrong: !ok };
    });

    if (wrongIndexes.length > 0) {
      submitIdiomAttempt(this.data.card.id, false, this.data.usedHint);
      this.playCue('wrong');
      this.setData({
        slots: checkedSlots,
        shake: true,
        feedback: `有 ${wrongIndexes.length} 个字不太对哦，轻点印槽里的字块可以取下来换`,
      });
      return;
    }

    const res = submitIdiomAttempt(this.data.card.id, true, this.data.usedHint);
    this.playCue('stamp');
    const c = this.data.card;
    const seal: SealRecord = {
      id: c.id,
      title: c.title,
      c0: targetChars[0],
      c1: targetChars[1],
      c2: targetChars[2],
      c3: targetChars[3],
      mastered: res.level >= 2,
    };
    const collectedSeals = [...this.data.collectedSeals.filter(s => s.id !== seal.id), seal];
    this.setData({
      phase: 'stamped',
      stampLevel: res.level,
      leveledUp: res.leveledUp,
      summary: res.summary,
      collectedSeals,
      feedback: '',
      shake: false,
    });
    try { wx.pageScrollTo({ scrollTop: 0, duration: 0 }); } catch { /* ignore */ }
  },

  nextIdiom() {
    const nextIdx = this.data.stepIndex + 1;
    if (nextIdx >= this._session.length) {
      this.setData({ phase: 'summary' });
      try { wx.pageScrollTo({ scrollTop: 0, duration: 0 }); } catch { /* ignore */ }
      return;
    }
    this.loadStep(nextIdx);
  },

  restartSession() {
    this.playCue('tap');
    this.startSession(this.data.theme, '');
  },

  openRelated(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset.id ?? '');
    if (!id) return;
    wx.navigateTo({ url: `${knowledgeAtlasUrl}?id=${encodeURIComponent(id)}` });
  },

  openAtlas() {
    const id = this.data.card?.id ?? '';
    const query = id ? `?id=${encodeURIComponent(id)}` : '';
    wx.navigateTo({ url: `${knowledgeAtlasUrl}${query}` });
  },

  goHome() {
    wx.reLaunch({ url: '/pages/family-home/family-home' });
  },
});
