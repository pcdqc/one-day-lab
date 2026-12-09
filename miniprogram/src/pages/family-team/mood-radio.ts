// Original, optional conversation prompts. The round lives only in the open page.
export const skies = [
  { icon: '☀️', label: '晴天' }, { icon: '☁️', label: '多云' },
  { icon: '🌧️', label: '小雨' }, { icon: '🍃', label: '起风' },
];
export const places = [
  { icon: '🏠', label: '在家时', prompt: '想起家里的哪一刻？' },
  { icon: '🌳', label: '出门时', prompt: '路上有什么想说的？' },
  { icon: '🤝', label: '和伙伴一起', prompt: '一起做什么时，你有这种感觉？' },
];
type Phase = 'intro' | 'pick' | 'tell' | 'listen' | 'check' | 'swap' | 'end';
export type Round = { phase: Phase; second: boolean; sky: string; skyIcon: string; place: string; placeIcon: string; prompt: string };
export function newRadio(second = false): Round {
  return { phase: second ? 'swap' : 'intro', second, sky: '', skyIcon: '', place: '', placeIcon: '', prompt: '' };
}
export function radioAction(round: Round, action: unknown, choice?: unknown): Round | null {
  const { phase } = round;
  if (phase === 'end') return null;
  if (action === 'skip' || (phase === 'check' && action === 'heard'))
    return round.second ? { ...newRadio(true), phase: 'end' } : newRadio(true);
  if (action === 'begin' && (phase === 'intro' || phase === 'swap')) return { ...round, phase: 'pick' };
  if (phase === 'pick') {
    const sky = skies.find(card => card.label === choice);
    if (action === 'sky' && sky) return { ...round, sky: sky.label, skyIcon: sky.icon };
    const place = places.find(card => card.label === choice);
    if (action === 'place' && place) return { ...round, place: place.label, placeIcon: place.icon, prompt: place.prompt };
    if (action === 'tell' && round.sky && round.place) return { ...round, phase: 'tell' };
  }
  if (phase === 'tell' && action === 'listen') return { ...round, phase: 'listen' };
  if (phase === 'listen' && action === 'check') return { ...round, phase: 'check' };
  if (phase === 'check' && action === 'again') return { ...round, phase: 'tell' };
  return null;
}
