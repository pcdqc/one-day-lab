import { clearAvatar } from "./avatar.ts";
import publication from "./family-publication.json";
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
      stickers: Array.isArray(raw.stickers)
        ? raw.stickers
            .filter((x: unknown) =>
              ["kitchen", "train", "garden", "team"].includes(String(x)),
            )
            .slice(0, 4)
        : [],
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
export function writeState(s: LocalState): boolean {
  try {
    wx.setStorageSync(KEY, s);
    return true;
  } catch {
    wx.showToast({ title: "本机空间不足，记录未保存", icon: "none" });
    return false;
  }
}
export function patchState(p: Partial<LocalState>) {
  return writeState({ ...readState(), ...p });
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
  const budget = tickBudget(state.budget, now, state.limit * 60_000);
  budget.active = active && budget.restUntil === 0 ? now : null;
  patchState({ budget });
  return budget;
}
export function clearFamily() {
  if (!clearAvatar()) return false;
  try {
    wx.removeStorageSync(KEY);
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
