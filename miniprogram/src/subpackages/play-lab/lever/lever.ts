import {
  computeLeverPhysics,
  generateEndlessLeverLevel,
  LEVER_LEVELS,
  type AnimalKind,
  type LeverLevel,
  type PegPlacement,
} from '../../../../../packages/family/play-lab.ts';
import { readState } from '../../../lib/family-runtime.ts';
import { directKnowledgeCard, lightUpKnowledge, openAtlasCard, playWoodenCue, recordLeverProgress } from '../shared.ts';

function spriteFor(kind: AnimalKind): string {
  return `/subpackages/play-lab/assets/toy-${kind}.png`;
}

type PegView = {
  peg: 1 | 2 | 3 | 4;
  item: {
    tokenId?: string;
    kind: AnimalKind;
    name: string;
    weight: number;
    img: string;
  } | null;
  highlight: boolean;
};

type TrayItemView = {
  id: string;
  kind: AnimalKind;
  name: string;
  weight: number;
  img: string;
  used: boolean;
};

Page({
  _level: LEVER_LEVELS[0] as LeverLevel,
  _rightMap: {} as Record<number, { tokenId: string; kind: AnimalKind; name: string; weight: number }>,
  _endlessSeed: 0,
  _audio: null as WechatMiniprogram.InnerAudioContext | null,

  data: {
    large: false,
    soundOn: false,
    levelIndex: 0,
    totalLevels: LEVER_LEVELS.length,
    isEndless: false,
    levelTitle: '',
    prompt: '',
    leftPegs: [] as PegView[],
    rightPegs: [] as PegView[],
    tray: [] as TrayItemView[],
    selectedTokenId: '',
    leftTorque: 0,
    rightTorque: 0,
    beamAngleDeg: 0,
    pointerAngleDeg: 0,
    balanced: false,
    hintText: '',
    statusLine: '',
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
    const isEndless = index >= LEVER_LEVELS.length;
    const lv = isEndless ? generateEndlessLeverLevel(++this._endlessSeed) : LEVER_LEVELS[index];
    this._level = lv;
    this._rightMap = {};
    const firstToken = lv.tray[0]?.id ?? '';
    this.setData({
      levelIndex: index,
      isEndless,
      levelTitle: lv.title,
      prompt: lv.prompt,
      selectedTokenId: firstToken,
      hintText: '',
      takeaway: lv.takeaway,
      knowledgeCard: directKnowledgeCard(lv.knowledgeId),
    });
    this.syncBoard(false);
  },

  syncBoard(triggerWinFx: boolean) {
    const lv = this._level;
    const leftPegNums: Array<1 | 2 | 3 | 4> = [4, 3, 2, 1];
    const rightPegNums: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

    const leftPegs: PegView[] = leftPegNums.map(peg => {
      const found = lv.leftItems.find(it => it.peg === peg);
      return {
        peg,
        item: found ? { kind: found.kind, name: found.name, weight: found.weight, img: spriteFor(found.kind) } : null,
        highlight: false,
      };
    });

    const rightItems: PegPlacement[] = [];
    const usedIds = new Set<string>();
    const rightPegs: PegView[] = rightPegNums.map(peg => {
      const placed = this._rightMap[peg];
      if (placed) {
        usedIds.add(placed.tokenId);
        rightItems.push({ peg, kind: placed.kind, name: placed.name, weight: placed.weight });
      }
      return {
        peg,
        item: placed
          ? { tokenId: placed.tokenId, kind: placed.kind, name: placed.name, weight: placed.weight, img: spriteFor(placed.kind) }
          : null,
        highlight: !placed && lv.highlightPeg === peg,
      };
    });

    const tray: TrayItemView[] = lv.tray.map(t => ({
      id: t.id,
      kind: t.kind,
      name: t.name,
      weight: t.weight,
      img: spriteFor(t.kind),
      used: usedIds.has(t.id),
    }));

    // Keep selectedTokenId pointing at an unused token if available
    let selectedTokenId = this.data.selectedTokenId;
    if (!selectedTokenId || usedIds.has(selectedTokenId)) {
      selectedTokenId = tray.find(t => !t.used)?.id ?? '';
    }

    const phys = computeLeverPhysics(lv.leftItems, rightItems);
    let statusLine = '';
    if (phys.balanced) {
      statusLine = `咔嗒！左边力矩 ${phys.leftTorque} = 右边力矩 ${phys.rightTorque}，木梁稳稳平衡啦！`;
    } else if (rightItems.length === 0) {
      statusLine = `当前左边力矩 ${phys.leftTorque} · 右边 0，选个小伙伴放进右边格子里试试！`;
    } else if (phys.diff < 0) {
      statusLine = `左边 ${phys.leftTorque}，右边 ${phys.rightTorque}（还轻了一点，试试挪到更远格或再添一位伙伴）`;
    } else {
      statusLine = `左边 ${phys.leftTorque}，右边 ${phys.rightTorque}（右边偏沉啦，试试往里挪一格或换轻一点的伙伴）`;
    }

    const newlyBalanced = triggerWinFx && phys.balanced && !this.data.balanced;
    if (newlyBalanced) {
      playWoodenCue(this, this.data.soundOn, 'win');
      try { wx.vibrateShort({ type: 'medium' }); } catch { /* ignore */ }
      lightUpKnowledge(lv.knowledgeId, true);
      recordLeverProgress(lv.id);
    }

    this.setData({
      leftPegs,
      rightPegs,
      tray,
      selectedTokenId,
      leftTorque: phys.leftTorque,
      rightTorque: phys.rightTorque,
      beamAngleDeg: phys.beamAngleDeg,
      pointerAngleDeg: phys.pointerAngleDeg,
      balanced: phys.balanced,
      statusLine,
    });
  },

  selectToken(e: WechatMiniprogram.TouchEvent) {
    if (this.data.balanced) return;
    const id = String(e.currentTarget.dataset.id ?? '');
    const tok = this.data.tray.find(t => t.id === id);
    if (!tok || tok.used) return;
    playWoodenCue(this, this.data.soundOn, 'tap');
    this.setData({ selectedTokenId: id });
  },

  tapRightPeg(e: WechatMiniprogram.TouchEvent) {
    if (this.data.balanced) return;
    const peg = Number(e.currentTarget.dataset.peg) as 1 | 2 | 3 | 4;
    if (!peg || peg < 1 || peg > 4) return;

    // If occupied, lift animal back into tray
    if (this._rightMap[peg]) {
      const removed = this._rightMap[peg];
      delete this._rightMap[peg];
      playWoodenCue(this, this.data.soundOn, 'tap');
      this.setData({ selectedTokenId: removed.tokenId });
      this.syncBoard(false);
      return;
    }

    // Place currently selected animal onto this peg
    const tok = this._level.tray.find(t => t.id === this.data.selectedTokenId);
    if (!tok) return;
    this._rightMap[peg] = { tokenId: tok.id, kind: tok.kind, name: tok.name, weight: tok.weight };
    playWoodenCue(this, this.data.soundOn, 'tap');
    this.syncBoard(true);
  },

  clearBoard() {
    if (Object.keys(this._rightMap).length === 0) return;
    this._rightMap = {};
    playWoodenCue(this, this.data.soundOn, 'tap');
    this.setData({
      selectedTokenId: this._level.tray[0]?.id ?? '',
      balanced: false,
    });
    this.syncBoard(false);
  },

  showHint() {
    playWoodenCue(this, this.data.soundOn, 'tap');
    this.setData({ hintText: this._level.hint });
  },

  nextLevel() {
    playWoodenCue(this, this.data.soundOn, 'tap');
    const nextIdx = this.data.isEndless ? LEVER_LEVELS.length : this.data.levelIndex + 1;
    this.loadLevel(nextIdx);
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
