import { clearAvatar } from "./avatar.ts";
import publication from "./family-publication.json";
import { normalizeGarden, type GardenLayout } from "../../../packages/family/decorate.ts";
const data = publication.catalog;
const sourceData = publication.sources;
import {
  AGES,
  tickBudget,
  type Age,
  type Role,
  type Story,
  type Unit,
  type ContrastPilot,
  type Budget,
} from "../../../packages/family/src/index.ts";
declare const __FAMILY_REVIEWED__: boolean;
export const reviewed =
  typeof __FAMILY_REVIEWED__ !== "undefined" && __FAMILY_REVIEWED__;
export const catalog = data as unknown as {
  version: number;
  status: string;
  ages: { id: Age; label: string; stage: string }[];
  units: Unit[];
  contrastPilots?: ContrastPilot[];
  stories: Story[];
  coop: {
    id: string;
    turn: string;
    title: string;
    visual: string;
    question: string;
    options: string[];
    answer: number;
    feedback: string;
    offline: boolean;
  }[];
};
export const sources = sourceData;
const unitIds = new Set(catalog.units.map(u => u.id));
const KEY = "family-play:v1";
let failedBudget: Budget | null = null;
let clearEpoch = 0;
export function familyClearEpoch() { return clearEpoch; }
export interface LocalState {
  ready: boolean;
  playReady: boolean;
  role: Role;
  age: Age;
  large: boolean;
  soundEnabled: boolean;
  limit: number;
  favorites: string[];
  stickers: string[];
  gardenLayout: GardenLayout;
  adultUntil: number;
  budget: Budget;
  stories: Record<string, unknown>;
}
export function readState(): LocalState {
  const defaults: LocalState = {
    ready: false,
    playReady: false,
    role: "parent",
    age: "preschool",
    large: false,
    soundEnabled: false,
    limit: 10,
    favorites: [],
    stickers: [],
    gardenLayout: normalizeGarden(undefined, []),
    adultUntil: 0,
    budget: { used: 0, active: null, restUntil: 0 },
    stories: {},
  };
  try {
    const raw = wx.getStorageSync(KEY);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
    const finite = (v: unknown): v is number =>
      typeof v === "number" && Number.isFinite(v) && v >= 0;
    const b = raw.budget;
    const stickers: string[] = Array.isArray(raw.stickers)
      ? raw.stickers.filter((x: unknown) => typeof x === "string" && ["kitchen", "train", "garden", "team"].includes(x)).slice(0, 4) : [];
    return {
      ready: raw.ready === true,
      playReady: Object.prototype.hasOwnProperty.call(raw, "playReady")
        ? raw.playReady === true
        : raw.ready === true && raw.age === "preschool",
      role: ["parent", "grandparent", "caregiver"].includes(raw.role)
        ? raw.role
        : "parent",
      age: AGES.includes(raw.age) ? raw.age : "preschool",
      large: raw.large === true,
      soundEnabled: raw.soundEnabled === true,
      limit: [5, 10, 15].includes(raw.limit) ? raw.limit : 10,
      favorites: Array.isArray(raw.favorites)
        ? [...new Set<string>(raw.favorites
            .filter(
              (x: unknown) =>
                typeof x === "string" && unitIds.has(x),
            ))]
        : [],
      stickers,
      gardenLayout: normalizeGarden(raw.gardenLayout, stickers),
      adultUntil: finite(raw.adultUntil) ? raw.adultUntil : 0,
      stories:
        raw.stories &&
        typeof raw.stories === "object" &&
        !Array.isArray(raw.stories)
          ? raw.stories
          : {},
      budget:
        b &&
        finite(b.used) &&
        (b.active === null || finite(b.active)) &&
        finite(b.restUntil)
          ? { used: b.used, active: b.active, restUntil: b.restUntil }
          : defaults.budget,
    };
  } catch {
    return defaults;
  }
}
export function writeState(s: LocalState, notify = true): boolean {
  try {
    wx.setStorageSync(KEY, s);
    return true;
  } catch {
    if (notify) wx.showToast({ title: "本机空间不足，记录未保存", icon: "none" });
    return false;
  }
}
export function patchState(p: Partial<LocalState>) {
  return writeState({ ...readState(), ...p });
}
export function saveGarden(layout: GardenLayout): boolean {
  const state = readState(), normalized = normalizeGarden(layout, state.stickers);
  if (!Array.isArray(layout) || layout.length !== 9 || normalized.some((cell, i) => cell !== layout[i])) return false;
  return writeState({ ...state, gardenLayout: normalized });
}
export function adultAccess() {
  return readState().adultUntil > Date.now();
}
export function grantAdult() {
  patchState({ adultUntil: Date.now() + 30 * 60_000 });
}
export function needAdult(): boolean {
  if (adultAccess()) return true;
  wx.reLaunch({ url: "/pages/family-home/family-home?gate=1" });
  return false;
}
export function childBudget(active: boolean): Budget {
  const state = readState(),
    now = Date.now();
  const budget = tickBudget(failedBudget ?? state.budget, now, state.limit * 60_000);
  budget.active = active && budget.restUntil === 0 ? now : null;
  // Keep only failed budget writes in the shared runtime. Page drafts never
  // enter this cache or get saved as a side effect of a later clock tick.
  const saved = writeState({ ...state, budget }, failedBudget === null);
  failedBudget = saved ? null : { ...budget };
  return budget;
}
export function clearFamily() {
  if (!clearAvatar()) return false;
  try {
    wx.removeStorageSync(KEY);
    failedBudget = null;
    ++clearEpoch;
  } catch {
    wx.showToast({ title: "清除失败，请重试", icon: "none" });
    return false;
  }
  return true;
}
export function addSticker(id: string) {
  const s = readState();
  if (!s.stickers.includes(id)) patchState({ stickers: [...s.stickers, id] });
}
export function goHome() {
  wx.reLaunch({ url: "/pages/family-home/family-home" });
}
export function sourceCards(ids: string[]) {
  return sources.filter((s) => ids.includes(s.id));
}
export function copySource(event: WechatMiniprogram.TouchEvent) {
  const s = sources.find((s) => s.id === event.currentTarget.dataset.id);
  if (s) wx.setClipboardData({ data: s.url });
}
