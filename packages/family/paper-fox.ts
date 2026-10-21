/** 原创有限纸艺场景；规则不依赖平台、时钟、存储或动画。 */
export type PaperFoxVariant = 'under' | 'inside';
export interface PaperFoxState {
  readonly variant: PaperFoxVariant;
  readonly bookOpen: boolean;
  readonly bookRaised: boolean;
  readonly windowOpen: boolean;
  readonly curtainOpen: boolean;
  readonly fox: 'home' | 'curtain' | 'hand';
  readonly feedback: string;
}
export type PaperFoxAction =
  | { readonly type: 'book-open'; readonly open: boolean }
  | { readonly type: 'book-raise'; readonly raised: boolean }
  | { readonly type: 'window'; readonly open: boolean }
  | { readonly type: 'curtain'; readonly open: boolean }
  | { readonly type: 'take' }
  | { readonly type: 'touch-tail' };
export interface PaperFoxFrame {
  readonly covered: boolean;
  /** 完整狐狸可见；被遮盖时舞台仍可表现尾巴，但不能拿取。 */
  readonly foxVisible: boolean;
  readonly foxAnchor: 'desk' | 'book' | 'curtain' | 'hand';
  readonly complete: boolean;
}

export const PAPER_FOX_NOTES = Object.freeze({
  under: '狐狸压在蓝书下，尾巴露在外头，免得风把它吹走。',
  inside: '狐狸夹在蓝书里，尾巴露在外头，免得风把它吹走。',
});
export const PAPER_FOX_METADATA = Object.freeze({
  status: 'draft',
  contentVersion: 'paper-fox-r1',
  rights: '原创纸艺故事、规则与代码图形；人物和情境均为虚构，不使用外部人物肖像、声音或素材。',
});

export function createPaperFox(variant: PaperFoxVariant): PaperFoxState {
  return Object.freeze({
    variant, bookOpen: false, bookRaised: false, windowOpen: true,
    curtainOpen: false, fox: 'home', feedback: '',
  });
}

export function getPaperFoxFrame(state: PaperFoxState): PaperFoxFrame {
  if (state.fox === 'hand') {
    return { covered: false, foxVisible: true, foxAnchor: 'hand', complete: true };
  }
  if (state.fox === 'curtain') {
    return { covered: !state.curtainOpen, foxVisible: state.curtainOpen, foxAnchor: 'curtain', complete: false };
  }
  const covered = state.variant === 'under' ? !state.bookRaised : !state.bookOpen;
  return { covered, foxVisible: !covered, foxAnchor: state.variant === 'under' ? 'desk' : 'book', complete: false };
}

function withFeedback(state: PaperFoxState, feedback: string): PaperFoxState {
  return state.feedback === feedback ? state : Object.freeze({ ...state, feedback });
}

function coveredFeedback(state: PaperFoxState): string {
  if (state.fox === 'curtain') return '尾巴挂在帘脚，掀开看看';
  return state.variant === 'under' ? '还被书压着' : '还夹在书里';
}

/** 每次物件变化后统一检查风；帘脚和手中都是稳定落点。 */
function settleScene(state: PaperFoxState): PaperFoxState {
  if (state.fox === 'home' && !getPaperFoxFrame(state).covered && state.windowOpen) {
    return Object.freeze({ ...state, fox: 'curtain', feedback: '狐狸被风吹到窗边了' });
  }
  return Object.freeze(state);
}

export function reducePaperFox(state: PaperFoxState, action: PaperFoxAction): PaperFoxState {
  if (state.fox === 'hand') return state;
  switch (action.type) {
    case 'book-open':
      if (state.bookOpen === action.open) return state;
      return settleScene({ ...state, bookOpen: action.open, feedback: action.open ? '蓝书翻开了' : '蓝书合上了' });
    case 'book-raise':
      if (state.bookRaised === action.raised) return state;
      return settleScene({ ...state, bookRaised: action.raised, feedback: action.raised ? '整本蓝书抬起来了' : '蓝书放下了' });
    case 'window':
      if (state.windowOpen === action.open) return state;
      return settleScene({ ...state, windowOpen: action.open, feedback: action.open ? '窗打开了' : '窗关上了' });
    case 'curtain':
      if (state.curtainOpen === action.open) return state;
      return settleScene({ ...state, curtainOpen: action.open, feedback: action.open ? '帘子掀开了' : '帘子合上了' });
    case 'touch-tail':
      return withFeedback(state, getPaperFoxFrame(state).foxVisible ? '纸狐狸露出来了，拿起来吧' : coveredFeedback(state));
    case 'take':
      if (!getPaperFoxFrame(state).foxVisible) return withFeedback(state, coveredFeedback(state));
      return Object.freeze({ ...state, fox: 'hand', feedback: '找到纸狐狸了，小满接过它' });
    default:
      return state;
  }
}
