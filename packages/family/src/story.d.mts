import type { Story, StoryRun, RoundContent, Card } from "./index.ts";
export function startStory(story: Story, version: number): StoryRun;
export function resolveStoryRound(story: Story, run: StoryRun): RoundContent;
export function availableCards(story: Story, run: StoryRun): Card[];
export function playCard(story: Story, run: StoryRun, id: string): StoryRun;
