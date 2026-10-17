// Pure, shared by the app and the offline CMS validator. No storage or UI effects.
const owns = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
export function startStory(story, version) {
  return { storyId: story.id, version, turn: 0, time: 8, space: 2,
    progress: 0, last: "", log: [] };
}

export function resolveStoryRound(story, run) {
  if (run.storyId !== story.id || !Number.isInteger(run.turn) || run.turn < 0)
    throw Error("剧情回合无效");
  const round = story.rounds[run.turn];
  if (!round) throw Error("本局已结束");
  if (!owns(round, "variants")) return round;
  if (!story.playPlanValues?.includes(run.playPlan))
    throw Error("剧情约定缺失或无效");
  const matches = round.variants.filter(v => v.when === run.playPlan);
  if (matches.length !== 1) throw Error("剧情约定没有唯一回合");
  return matches[0];
}

export function availableCards(story, run) {
  if (run.storyId === story.id && run.turn === story.rounds.length) return [];
  return resolveStoryRound(story, run).options.filter(c => c.style !== run.last);
}

export function playCard(story, run, id) {
  if (run.storyId !== story.id || run.turn >= story.rounds.length)
    throw Error("本局已结束");
  const card = availableCards(story, run).find(c => c.id === id);
  if (!card) throw Error("请选当前可用的回应");
  if (owns(card, "setPlayPlan") && !story.playPlanValues?.includes(card.setPlayPlan))
    throw Error("剧情约定赋值无效");
  let progress = card.progress, feedback = card.feedback;
  if (card.style === "help" && run.space <= 1) {
    progress = 1;
    feedback = card.lowSpaceFeedback;
  }
  if (card.style === "listen" && run.time <= 2) {
    progress = 0;
    feedback = card.lowTimeFeedback;
  }
  return {
    ...run, turn: run.turn + 1,
    time: Math.max(0, run.time - card.cost),
    space: Math.max(0, Math.min(8, run.space + card.space)),
    progress: run.progress + progress, last: card.style,
    ...(card.setPlayPlan === undefined ? {} : { playPlan: card.setPlayPlan }),
    log: [...run.log, { cardId: card.id, label: card.label, feedback }],
  };
}
