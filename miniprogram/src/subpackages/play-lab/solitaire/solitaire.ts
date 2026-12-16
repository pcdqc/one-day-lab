import { summarizeKnowledge } from '../../../../../packages/family/knowledge-graph.ts';
import { buildTrainRoute, type TrainOption, type TrainRoute } from '../../../../../packages/family/play-lab.ts';
import { readState } from '../../../lib/family-runtime.ts';
import { calmLinkFor, lightUpKnowledge, lightUpMany, openAtlasCard, playWoodenCue, readKnowledgeState, recordTrainTicket } from '../shared.ts';

type ChainChip = {
  id: string;
  title: string;
  pinyin: string;
  memoryLine: string;
};

Page({
  _route: null as TrainRoute | null,
  _seed: 1,
  _audio: null as WechatMiniprogram.InnerAudioContext | null,

  data: {
    large: false,
    soundOn: false,
    coopMode: true,
    conductor: '孩子车长',
    phase: 'play' as 'play' | 'done',
    stepIndex: 0,
    totalSteps: 4,
    litCount: 0,
    prevTitle: '',
    prevHead: '',
    prevTail: '',
    tailPinyin: '',
    matchHint: '同字或同音皆可',
    options: [] as TrainOption[],
    selectedId: '',
    wrongId: '',
    shake: false,
    clueText: '',
    coupledList: [] as ChainChip[],
    calmCard: null as { id: string; title: string; hallLabel: string; reason: string } | null,
  },

  onLoad() {
    const st = readState();
    this._seed = (Date.now() % 97) + 1;
    this.setData({ large: st.large, soundOn: st.soundEnabled });
    this.startNewTrain();
  },

  onShow() {
    const st = readState();
    const summary = summarizeKnowledge(readKnowledgeState());
    this.setData({ large: st.large, litCount: summary.lit });
  },

  onUnload() {
    try { this._audio?.destroy(); } catch { /* ignore */ }
    this._audio = null;
  },

  toggleSound() {
    const soundOn = !this.data.soundOn;
    this.setData({ soundOn });
    if (soundOn) playWoodenCue(this, true, 'tap');
  },

  toggleCoop() {
    const coopMode = !this.data.coopMode;
    playWoodenCue(this, this.data.soundOn, 'tap');
    this.setData({
      coopMode,
      conductor: coopMode ? (this.data.stepIndex % 2 === 0 ? '孩子车长' : '大人车长') : '单人闯关',
    });
  },

  startNewTrain() {
    this._seed += 1;
    const route = buildTrainRoute(this._seed, 4);
    this._route = route;
    const start = route.startCard;
    const summary = summarizeKnowledge(readKnowledgeState());
    this.setData({
      phase: 'play',
      litCount: summary.lit,
      coupledList: [{
        id: start.id,
        title: start.title,
        pinyin: start.pinyin ?? '',
        memoryLine: start.memoryLine,
      }],
      calmCard: null,
    });
    this.loadStep(0);
  },

  loadStep(index: number) {
    const route = this._route;
    if (!route) return;
    const step = route.steps[index];
    if (!step) return;
    const title = step.prevCard.title;
    const conductor = this.data.coopMode
      ? index % 2 === 0 ? '孩子车长' : '大人车长'
      : '单人闯关';
    const matchHint = step.matchType === 'exact'
      ? `找「${step.tailChar}」字开头`
      : `找「${step.tailPinyin}」同音开头`;
    const clueText = step.matchType === 'exact'
      ? `找一节以「${step.tailChar}（${step.tailPinyin}）」开头的成语车厢，咔嗒挂上火车！`
      : `来一节趣味同音接龙：找以「${step.tailPinyin}」音开头的成语车厢！`;

    this.setData({
      stepIndex: index,
      totalSteps: route.steps.length,
      conductor,
      prevTitle: title,
      prevHead: title.slice(0, 3),
      prevTail: step.tailChar,
      tailPinyin: step.tailPinyin,
      matchHint,
      options: step.options,
      selectedId: '',
      wrongId: '',
      shake: false,
      clueText,
    });
  },

  tapOption(e: WechatMiniprogram.TouchEvent) {
    if (this.data.phase !== 'play') return;
    const id = String(e.currentTarget.dataset.id ?? '');
    if (!id) return;
    // Tapping an already-selected carriage immediately couples it for smooth 1-tap play
    if (this.data.selectedId === id) {
      this.coupleSelected();
      return;
    }
    playWoodenCue(this, this.data.soundOn, 'tap');
    this.setData({ selectedId: id, wrongId: '', shake: false });
  },

  coupleSelected() {
    if (this.data.phase !== 'play' || !this.data.selectedId || !this._route) return;
    const step = this._route.steps[this.data.stepIndex];
    if (!step) return;
    const chosen = step.options.find(o => o.id === this.data.selectedId);
    if (!chosen) return;

    if (!chosen.correct) {
      playWoodenCue(this, this.data.soundOn, 'bump');
      try { wx.vibrateShort({ type: 'light' }); } catch { /* ignore */ }
      this.setData({
        wrongId: chosen.id,
        shake: true,
        clueText: `「${chosen.title}」车头不对哦！看车尾「${step.tailChar}（${step.tailPinyin}）」，换一节车厢试试～`,
      });
      return;
    }

    // Coupled successfully!
    playWoodenCue(this, this.data.soundOn, 'win');
    try { wx.vibrateShort({ type: 'medium' }); } catch { /* ignore */ }
    const { summary } = lightUpKnowledge(chosen.id, false);
    const nextCoupled: ChainChip[] = [
      ...this.data.coupledList,
      {
        id: chosen.id,
        title: chosen.title,
        pinyin: chosen.pinyin,
        memoryLine: chosen.memoryLine,
      },
    ];

    const nextIdx = this.data.stepIndex + 1;
    if (nextIdx >= this._route.steps.length) {
      const doneRes = lightUpMany(this._route.allCards.map(c => c.id));
      recordTrainTicket();
      const calm = calmLinkFor(this._route.allCards[this._route.allCards.length - 1].id);
      this.setData({
        phase: 'done',
        coupledList: nextCoupled,
        litCount: doneRes.summary.lit,
        calmCard: calm,
      });
      try { wx.pageScrollTo({ scrollTop: 0, duration: 150 }); } catch { /* ignore */ }
      return;
    }

    this.setData({
      coupledList: nextCoupled,
      litCount: summary.lit,
    });
    this.loadStep(nextIdx);
  },

  openAtlas() {
    openAtlasCard();
  },

  openCalmCard() {
    if (this.data.calmCard) openAtlasCard(this.data.calmCard.id);
  },

  openTicketIdiom(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset.id ?? '');
    if (id) openAtlasCard(id);
  },

  goHome() {
    wx.navigateBack({ fail: () => wx.reLaunch({ url: '/pages/family-home/family-home' }) });
  },
});
