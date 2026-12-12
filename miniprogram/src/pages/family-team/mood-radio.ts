// Original, optional conversation prompts & tactile radio channel data.
// Every round lives strictly in page memory and is never persisted or recorded.
export const skies = [
  {
    id: 'sun',
    icon: '☀️',
    label: '晴天',
    freq: '88.6',
    channel: '晴天频道',
    dialPos: 16,
    knobDeg: -48,
    img: '/assets/mood-radio/sky-sun.png',
    tint: 'sun',
  },
  {
    id: 'cloud',
    icon: '☁️',
    label: '多云',
    freq: '92.4',
    channel: '多云频道',
    dialPos: 40,
    knobDeg: -14,
    img: '/assets/mood-radio/sky-cloud.png',
    tint: 'cloud',
  },
  {
    id: 'rain',
    icon: '🌧️',
    label: '小雨',
    freq: '96.2',
    channel: '小雨频道',
    dialPos: 64,
    knobDeg: 22,
    img: '/assets/mood-radio/sky-rain.png',
    tint: 'rain',
  },
  {
    id: 'wind',
    icon: '🍃',
    label: '起风',
    freq: '99.8',
    channel: '起风频道',
    dialPos: 84,
    knobDeg: 54,
    img: '/assets/mood-radio/sky-wind.png',
    tint: 'wind',
  },
] as const;

export const places = [
  {
    id: 'home',
    icon: '🏠',
    label: '在家时',
    shortLabel: '在家时',
    prompt: '想起家里的哪一刻？',
    img: '/assets/mood-radio/scene-home.png',
  },
  {
    id: 'out',
    icon: '🌳',
    label: '出门时',
    shortLabel: '出门时',
    prompt: '路上有什么想说的？',
    img: '/assets/mood-radio/scene-out.png',
  },
  {
    id: 'friend',
    icon: '🤝',
    label: '和伙伴一起',
    shortLabel: '和伙伴',
    prompt: '一起做什么时，你有这种感觉？',
    img: '/assets/mood-radio/scene-friend.png',
  },
] as const;

// 36 original offline signal cards (3 per weather x place) for high replayability.
export const signalDeck: Record<string, readonly string[]> = {
  'sun:home': [
    '在家里像晴天一样，如果把这份开心做成一种小点心，它是什么味道的？',
    '家里刚刚哪一个瞬间，让你心里亮起了一盏暖暖的小太阳？',
    '给今天的晴天配一个声音暗号（比如叮咚、嘿嘿、噗通），你会选哪个？',
  ],
  'sun:out': [
    '出门路上像晴天一样，你看到了什么让人忍不住想笑的小发现？',
    '如果把今天出门的好心情寄给天上的小鸟，你会请它捎去哪一句话？',
    '刚才出门时，有没有哪一小步让你觉得自己特别轻快、特别棒？',
  ],
  'sun:friend': [
    '和伙伴一起像晴天一样，哪一刻笑得最响，像阳光洒满操场？',
    '如果给你们今天的合作起个电台节目名，你会叫它什么？',
    '和伙伴在一起的什么小动作，让你觉得心里暖洋洋的？',
  ],
  'cloud:home': [
    '在家里像多云一样，如果把这朵云画成一只小动物，它现在在干嘛？',
    '云朵后面常常藏着一点点想说又没说的话——现在轻轻讲一句试试？',
    '家里刚才哪件事让你有点拿不准，像半晴半阴的天？',
  ],
  'cloud:out': [
    '出门时像多云一样，路上哪一幕让你心里飘过一朵软软的小云？',
    '如果这朵小云会说话，出门时它最想悄悄告诉你什么？',
    '要是给这朵多云添一笔颜色，你现在最想给它涂什么色？',
  ],
  'cloud:friend': [
    '刚才和伙伴一起像多云，如果把这朵云画成一只小动物，它在干嘛？',
    '和伙伴玩的时候，哪一刻像云朵轻轻遮了一下太阳？',
    '如果能递给那朵小云一件小法宝，你最想递给它什么？',
  ],
  'rain:home': [
    '在家里像下小雨一样，如果把这朵小雨云装进玻璃瓶，你想把它放到哪里？',
    '刚才在家里，是哪一滴“小雨点”落下来，让你有点委屈或累了？',
    '下雨天需要一把舒服的小伞——此刻你最想要抱抱、安静，还是听个笑话？',
  ],
  'rain:out': [
    '出门时像小雨一样，路上什么事让你觉得脚步重重的、滴答滴答？',
    '如果有一件魔法小雨衣能挡住刚才的不开心，你希望它是什么颜色的？',
    '出门遇到小雨云时，最想拉着谁的手慢慢走完这段路？',
  ],
  'rain:friend': [
    '和伙伴一起像下小雨，刚才哪一句或哪一下，让心里嘀嗒落了小雨滴？',
    '如果小雨云可以给伙伴发一条三个字的悄悄话，你想发哪三个字？',
    '下雨之后常常会起彩虹——现在你最想被怎样轻轻接住？',
  ],
  'wind:home': [
    '给家里这阵心情小风起个外号吧！它是赶时间风、吹泡泡风，还是呼呼急躁风？',
    '家里刚刚什么事像一阵风吹过来，让心里咕噜噜转起来了？',
    '如果把这阵风装进小风车，吹完三下你想让它把什么带走？',
  ],
  'wind:out': [
    '出门遇到一阵心情小风，它把你推着跑，还是吹得你东张西望？',
    '给今天路上的这阵风配个动作或呼呼声，让听众猜猜风有多大！',
    '出门时哪一刻像起风一样突然变了节奏，让你措手不及或超兴奋？',
  ],
  'wind:friend': [
    '和伙伴一起像起风一样，是热闹得停不下来，还是有点乱糟糟？',
    '如果这阵风能帮你们把刚才一个小误会吹散，你最想吹走哪一句？',
    '和伙伴玩得像起风时，你最想喊出哪个好玩的声音暗号？',
  ],
};

function deckFor(skyId: string, placeId: string): readonly string[] {
  return signalDeck[`${skyId}:${placeId}`] ?? ['今天心里冒出了什么小画面，想到什么就说什么吧？'];
}

type Phase = 'intro' | 'pick' | 'tell' | 'listen' | 'check' | 'swap' | 'end';
export type Round = {
  phase: Phase;
  second: boolean;
  sky: string;
  skyIcon: string;
  skyId: string;
  skyImg: string;
  place: string;
  placeShort: string;
  placeIcon: string;
  placeId: string;
  placeImg: string;
  prompt: string;
  freq: string;
  channel: string;
  dialPos: number;
  knobDeg: number;
  signalIndex: number;
  signalCard: string;
  signalCount: number;
  echoSent: boolean;
  echoWave: number;
  completedCount: number;
};

export function newRadio(second = false, completedCount = 0): Round {
  return {
    phase: second ? 'swap' : 'intro',
    second,
    sky: '',
    skyIcon: '',
    skyId: '',
    skyImg: '',
    place: '',
    placeShort: '',
    placeIcon: '',
    placeId: '',
    placeImg: '',
    prompt: '',
    freq: '92.4',
    channel: '待调频',
    dialPos: 40,
    knobDeg: -14,
    signalIndex: 0,
    signalCard: '',
    signalCount: 0,
    echoSent: false,
    echoWave: 0,
    completedCount,
  };
}

function applySky(round: Round, sky: typeof skies[number]): Round {
  const deck = round.placeId ? deckFor(sky.id, round.placeId) : [];
  const signalIndex = deck.length ? round.signalIndex % deck.length : 0;
  return {
    ...round,
    sky: sky.label,
    skyIcon: sky.icon,
    skyId: sky.id,
    skyImg: sky.img,
    freq: sky.freq,
    channel: sky.channel,
    dialPos: sky.dialPos,
    knobDeg: sky.knobDeg,
    signalIndex,
    signalCard: deck[signalIndex] ?? '',
    signalCount: deck.length,
  };
}

function applyPlace(round: Round, place: typeof places[number]): Round {
  const deck = round.skyId ? deckFor(round.skyId, place.id) : [];
  const signalIndex = deck.length ? round.signalIndex % deck.length : 0;
  return {
    ...round,
    place: place.label,
    placeShort: place.shortLabel,
    placeIcon: place.icon,
    placeId: place.id,
    placeImg: place.img,
    prompt: place.prompt,
    signalIndex,
    signalCard: deck[signalIndex] ?? '',
    signalCount: deck.length,
  };
}

export function radioAction(round: Round, action: unknown, choice?: unknown): Round | null {
  const { phase } = round;
  if (phase === 'end') return null;
  if (action === 'skip' || (phase === 'check' && action === 'heard')) {
    const nextDone = round.completedCount + (phase === 'check' && action === 'heard' ? 1 : 0);
    return round.second ? { ...newRadio(true, nextDone), phase: 'end' } : newRadio(true, nextDone);
  }
  if (action === 'begin' && (phase === 'intro' || phase === 'swap')) return { ...round, phase: 'pick' };
  if (phase === 'pick') {
    if (action === 'tune') {
      const idx = skies.findIndex(card => card.id === round.skyId);
      const nextSky = skies[(idx + 1) % skies.length];
      return applySky(round, nextSky);
    }
    const sky = skies.find(card => card.label === choice);
    if (action === 'sky' && sky) return applySky(round, sky);
    const place = places.find(card => card.label === choice);
    if (action === 'place' && place) return applyPlace(round, place);
    if (action === 'tell' && round.sky && round.place) {
      const deck = deckFor(round.skyId, round.placeId);
      const signalIndex = round.second ? 1 % deck.length : 0;
      return {
        ...round,
        phase: 'tell',
        signalIndex,
        signalCard: deck[signalIndex] ?? round.prompt,
        signalCount: deck.length,
        echoSent: false,
      };
    }
  }
  if (phase === 'tell') {
    if (action === 'shuffle') {
      const deck = deckFor(round.skyId, round.placeId);
      if (!deck.length) return null;
      const nextIndex = (round.signalIndex + 1) % deck.length;
      return { ...round, signalIndex: nextIndex, signalCard: deck[nextIndex], signalCount: deck.length };
    }
    if (action === 'listen') return { ...round, phase: 'listen', echoSent: false };
  }
  if (phase === 'listen') {
    if (action === 'echo') return { ...round, echoSent: true, echoWave: round.echoWave + 1 };
    if (action === 'check') return { ...round, phase: 'check', echoSent: true };
  }
  if (phase === 'check' && action === 'again') return { ...round, phase: 'tell', echoSent: false };
  return null;
}
