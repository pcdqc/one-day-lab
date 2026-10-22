import { createTrial, normalizeTrial, reduceTrial, type TheatreTrial, type TrialEvent } from '../../../packages/family/theatre-trial.ts';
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
let budgetSessionStarted = false;
let clearEpoch = 0;
// Session-only preparation for the new scene; never reuse theatre consent or
// add fields to existing records. A clear or cold runtime invalidates it.
let paperFoxPreparedEpoch = -1;
export function paperFoxPrepared() { return paperFoxPreparedEpoch === clearEpoch; }
export function preparePaperFox(epoch: number) {
  if (epoch !== clearEpoch) return false;
  paperFoxPreparedEpoch = epoch;
  return true;
}
// Separate session-only preparation for the hide-and-seek scene.
let paperHidePreparedEpoch = -1;
export function paperHidePrepared() { return paperHidePreparedEpoch === clearEpoch; }
export function preparePaperHide(epoch: number) {
  if (epoch !== clearEpoch) return false;
  paperHidePreparedEpoch = epoch;
  return true;
}
let roadPreparedEpoch = -1;
export function roadPrepared() { return roadPreparedEpoch === clearEpoch; }
export function prepareRoad(epoch: number) {
  if (epoch !== clearEpoch) return false;
  roadPreparedEpoch = epoch;
  return true;
}
// Independent session-only preparation; no new persisted records or consent reuse.
let shadowPlayPreparedEpoch = -1;
export function shadowPlayPrepared() { return shadowPlayPreparedEpoch === clearEpoch; }
export function prepareShadowPlay(epoch: number) {
  if (epoch !== clearEpoch) return false;
  shadowPlayPreparedEpoch = epoch;
  return true;
}
let printShopPreparedEpoch = -1;
export function printShopPrepared() { return printShopPreparedEpoch === clearEpoch; }
export function preparePrintShop(epoch: number) {
  if (epoch !== clearEpoch) return false;
  printShopPreparedEpoch = epoch;
  return true;
}
let balancePreparedEpoch = -1;
export function balancePrepared() { return balancePreparedEpoch === clearEpoch; }
export function prepareBalance(epoch: number) {
  if (epoch !== clearEpoch) return false;
  balancePreparedEpoch = epoch;
  return true;
}
let waterSharePreparedEpoch = -1;
export function waterSharePrepared() { return waterSharePreparedEpoch === clearEpoch; }
export function prepareWaterShare(epoch: number) {
  if (epoch !== clearEpoch) return false;
  waterSharePreparedEpoch = epoch;
  return true;
}
let packingPreparedEpoch = -1;
export function packingPrepared() { return packingPreparedEpoch === clearEpoch; }
export function preparePacking(epoch: number) {
  if (epoch !== clearEpoch) return false;
  packingPreparedEpoch = epoch;
  return true;
}
let trialFault = false;
function trialProjection(trial: TheatreTrial): TheatreTrial {
  return trialFault ? reduceTrial(trial, { type: "writeFailure", date: theatreDate() }) : trial;
}
function theatreDate() { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); }
export function familyClearEpoch() { return clearEpoch; }
export interface LocalState {
  ready: boolean;
  playReady: boolean;
  theatreReady: boolean;
  theatreTrial: TheatreTrial;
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
    theatreReady: false,
    theatreTrial: trialProjection(createTrial()),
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
      theatreReady: raw.theatreReady === true,
      theatreTrial: trialProjection(normalizeTrial(raw.theatreTrial)),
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
    const projected = trialFault ? { ...s, theatreTrial: trialProjection(normalizeTrial(s.theatreTrial)) } : s;
    wx.setStorageSync(KEY, projected);
    if (trialFault) trialFault = false;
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
  // An active timestamp belongs to its live runtime. A cold launch cannot
  // charge the unobserved gap after a force-stop or developer-tool rebuild.
  // Preserve settled usage and any real rest deadline. Same-runtime pages
  // still share the exact live/failed budget.
  const previous = failedBudget ?? state.budget;
  const budget = tickBudget(budgetSessionStarted ? previous : { ...previous, active: null }, now, state.limit * 60_000);
  budgetSessionStarted = true;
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
    trialFault = false;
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

export function prepareTheatre(epoch: number): boolean {
  return epoch === clearEpoch && patchState({ theatreReady: true });
}
export function readTheatreTrial(): TheatreTrial { return readState().theatreTrial; }
function saveTrialEvent(event: TrialEvent, epoch: number): boolean {
  if (epoch !== clearEpoch) return false;
  // A failed statistic never survives as an old valid window through another
  // page's successful budget/preferences write. Only a missing window recovers.
  if (trialFault && !writeState(readState())) return false;
  const state = readState(), next = reduceTrial(state.theatreTrial, event);
  if (JSON.stringify(next) === JSON.stringify(state.theatreTrial)) return true;
  const saved = writeState({ ...state, theatreTrial: next });
  if (!saved) trialFault = true;
  return saved;
}
export function setTheatreTrial(enabled: boolean, epoch: number): boolean {
  return saveTrialEvent({ type: enabled ? 'enable' : 'disable', date: theatreDate() }, epoch);
}
export function theatreTrialEvent(event: TrialEvent, epoch: number): boolean {
  if (['enable', 'disable', 'confirmIntegrity', 'reportMissing'].includes(event.type)) return false;
  return saveTrialEvent(event, epoch);
}
export function confirmTheatreIntegrity(valid: boolean, epoch: number): boolean {
  return saveTrialEvent({ type: valid ? 'confirmIntegrity' : 'reportMissing', date: theatreDate() }, epoch);
}
