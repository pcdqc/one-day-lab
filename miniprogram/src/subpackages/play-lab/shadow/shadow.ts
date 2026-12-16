import {
  checkShadowMatch,
  computeShadowProjection,
  SHADOW_DISTANCES,
  SHADOW_LEVELS,
  SUN_ANGLES,
  type ShadowLevel,
  type ShadowProjection,
} from '../../../../../packages/family/play-lab.ts';
import { readState } from '../../../lib/family-runtime.ts';
import { directKnowledgeCard, lightUpKnowledge, openAtlasCard, playWoodenCue, recordShadowProgress } from '../shared.ts';

function propSprite(prop: 'bamboo' | 'sundial'): string {
  return prop === 'sundial'
    ? '/subpackages/play-lab/assets/shadow-sundial.png'
    : '/subpackages/play-lab/assets/shadow-bamboo.png';
}

Page({
  _level: SHADOW_LEVELS[0] as ShadowLevel,
  _audio: null as WechatMiniprogram.InnerAudioContext | null,

  data: {
    large: false,
    soundOn: false,
    levelIndex: 0,
    totalLevels: SHADOW_LEVELS.length,
    levelTitle: '',
    prop: 'bamboo' as 'bamboo' | 'sundial',
    propImg: '/subpackages/play-lab/assets/shadow-bamboo.png',
    prompt: '',
    angles: SUN_ANGLES,
    distances: SHADOW_DISTANCES,
    angleIndex: 0 as 0 | 1 | 2 | 3 | 4,
    distIndex: 1 as 0 | 1 | 2,
    showDistanceControl: false,
    proj: computeShadowProjection(0, 1) as ShadowProjection,
    targetProj: computeShadowProjection(0, 1) as ShadowProjection,
    matched: false,
    feedback: '',
    takeaway: '',
    knowledgeCard: null as { id: string; title: string; hallLabel: string; memoryLine: string } | null,
  },

  onLoad() {
    const st = readState();
    this.setData({ large: st.large, soundOn: st.soundEnabled });
    this.loadLevel(0);
  },

  onShow() {
    this.setData({ large: readState().large });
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

  loadLevel(index: number) {
    const safeIdx = ((index % SHADOW_LEVELS.length) + SHADOW_LEVELS.length) % SHADOW_LEVELS.length;
    const lv = SHADOW_LEVELS[safeIdx];
    this._level = lv;
    const proj = computeShadowProjection(lv.startAngle, lv.startDist);
    const targetProj = computeShadowProjection(lv.targetAngle, lv.targetDist);
    this.setData({
      levelIndex: safeIdx,
      levelTitle: lv.title,
      prop: lv.prop,
      propImg: propSprite(lv.prop),
      prompt: lv.prompt,
      angleIndex: lv.startAngle,
      distIndex: lv.startDist,
      showDistanceControl: lv.showDistanceControl,
      proj,
      targetProj,
      matched: false,
      feedback: '',
      takeaway: lv.takeaway,
      knowledgeCard: directKnowledgeCard(lv.knowledgeId),
    });
  },

  selectAngle(e: WechatMiniprogram.TouchEvent) {
    const idx = Number(e.currentTarget.dataset.index) as 0 | 1 | 2 | 3 | 4;
    if (idx < 0 || idx > 4 || idx === this.data.angleIndex) return;
    playWoodenCue(this, this.data.soundOn, 'tap');
    const proj = computeShadowProjection(idx, this.data.distIndex);
    this.setData({
      angleIndex: idx,
      proj,
      matched: false,
      feedback: '',
    });
  },

  selectDist(e: WechatMiniprogram.TouchEvent) {
    const idx = Number(e.currentTarget.dataset.index) as 0 | 1 | 2;
    if (idx < 0 || idx > 2 || idx === this.data.distIndex) return;
    playWoodenCue(this, this.data.soundOn, 'tap');
    const proj = computeShadowProjection(this.data.angleIndex, idx);
    this.setData({
      distIndex: idx,
      proj,
      matched: false,
      feedback: '',
    });
  },

  verifyShadow() {
    if (this.data.matched) {
      this.nextLevel();
      return;
    }
    const lv = this._level;
    const res = checkShadowMatch(lv, this.data.angleIndex, this.data.distIndex);
    if (res.matched) {
      playWoodenCue(this, this.data.soundOn, 'win');
      try { wx.vibrateShort({ type: 'medium' }); } catch { /* ignore */ }
      lightUpKnowledge(lv.knowledgeId, true);
      recordShadowProgress(lv.id);
      this.setData({
        matched: true,
        feedback: res.feedback,
      });
    } else {
      playWoodenCue(this, this.data.soundOn, 'bump');
      this.setData({
        matched: false,
        feedback: res.feedback,
      });
    }
  },

  nextLevel() {
    playWoodenCue(this, this.data.soundOn, 'tap');
    if (this.data.levelIndex + 1 >= SHADOW_LEVELS.length) {
      wx.showToast({ title: '10 幕光影剧全部通关，重温第 1 幕！', icon: 'none' });
      this.loadLevel(0);
    } else {
      this.loadLevel(this.data.levelIndex + 1);
    }
  },

  prevLevel() {
    if (this.data.levelIndex <= 0) return;
    playWoodenCue(this, this.data.soundOn, 'tap');
    this.loadLevel(this.data.levelIndex - 1);
  },

  openKnowledge() {
    openAtlasCard(this._level.knowledgeId);
  },
});
