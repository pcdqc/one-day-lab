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
declare const __LEAN_LAUNCH__: boolean;
export const leanLaunch =
  typeof __LEAN_LAUNCH__ !== "undefined" && __LEAN_LAUNCH__;
export const idiomPressUrl = leanLaunch
  ? "/pages/family-idiom/family-idiom"
  : "/subpackages/idiom-press/play/play";
export const knowledgeAtlasUrl = leanLaunch
  ? "/pages/family-atlas/family-atlas"
  : "/subpackages/idiom-press/atlas/atlas";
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
type ReadReason = 'read' | 'invalid' | 'conflict';
export type CheckedState = { ok: true; epoch: number; source: 'stored' | 'missing'; state: LocalState } | { ok: false; epoch: number; reason: ReadReason };
export type FamilySnapshot = { ok: true; epoch: number; state: LocalState; budget: Budget; persisted: boolean } | { ok: false; epoch: number; reason: ReadReason };
let lastGood: LocalState | null = null;
let storedSeen = false;
let adultRevoked = false;
let updating = false;
let liveBudget: { budget: Budget; base: Budget; limit: number; dirty: boolean } | null = null;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const sameBudget = (a: Budget, b: Budget) => a.used === b.used && a.active === b.active && a.restUntil === b.restUntil;
function readFailure(reason: ReadReason): CheckedState & { ok: false } {
  // Settle only the previously permitted interval, once, then suspend the clock.
  if (liveBudget && liveBudget.budget.active !== null) {
    liveBudget.budget = { ...tickBudget(liveBudget.budget, Date.now(), liveBudget.limit * 60000), active: null };
    liveBudget.dirty = true;
  }
  return { ok: false, epoch: clearEpoch, reason };
}
let budgetSessionStarted = false;
let clearEpoch = 0;
// Session-only preparation for the new scene; never reuse theatre consent or
// add fields to existing records. A clear or cold runtime invalidates it.
let paperFoxPreparedEpoch = -1;
export function paperFoxPrepared() { return paperFoxPreparedEpoch === clearEpoch; }
export function preparePaperFox(epoch: number) {
  if (epoch !== clearEpoch || !readStateChecked().ok) return false;
  paperFoxPreparedEpoch = epoch;
  return true;
}
// Separate session-only preparation for the hide-and-seek scene.
let paperHidePreparedEpoch = -1;
export function paperHidePrepared() { return paperHidePreparedEpoch === clearEpoch; }
export function preparePaperHide(epoch: number) {
  if (epoch !== clearEpoch || !readStateChecked().ok) return false;
  paperHidePreparedEpoch = epoch;
  return true;
}
let roadPreparedEpoch = -1;
export function roadPrepared() { return roadPreparedEpoch === clearEpoch; }
export function prepareRoad(epoch: number) {
  if (epoch !== clearEpoch || !readStateChecked().ok) return false;
  roadPreparedEpoch = epoch;
  return true;
}
// Independent session-only preparation; no new persisted records or consent reuse.
let shadowPlayPreparedEpoch = -1;
export function shadowPlayPrepared() { return shadowPlayPreparedEpoch === clearEpoch; }
export function prepareShadowPlay(epoch: number) {
  if (epoch !== clearEpoch || !readStateChecked().ok) return false;
  shadowPlayPreparedEpoch = epoch;
  return true;
}
let printShopPreparedEpoch = -1;
export function printShopPrepared() { return printShopPreparedEpoch === clearEpoch; }
export function preparePrintShop(epoch: number) {
  if (epoch !== clearEpoch || !readStateChecked().ok) return false;
  printShopPreparedEpoch = epoch;
  return true;
}
let balancePreparedEpoch = -1;
export function balancePrepared() { return balancePreparedEpoch === clearEpoch; }
export function prepareBalance(epoch: number) {
  if (epoch !== clearEpoch || !readStateChecked().ok) return false;
  balancePreparedEpoch = epoch;
  return true;
}
let waterSharePreparedEpoch = -1;
export function waterSharePrepared() { return waterSharePreparedEpoch === clearEpoch; }
export function prepareWaterShare(epoch: number) {
  if (epoch !== clearEpoch || !readStateChecked().ok) return false;
  waterSharePreparedEpoch = epoch;
  return true;
}
let packingPreparedEpoch = -1;
export function packingPrepared() { return packingPreparedEpoch === clearEpoch; }
export function preparePacking(epoch: number) {
  if (epoch !== clearEpoch || !readStateChecked().ok) return false;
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
function defaultState(): LocalState {
  return {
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
}
function normalizeState(raw: Record<string, any>): LocalState {
  const defaults = defaultState();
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
}
export function readStateChecked(): CheckedState {
  const epoch = clearEpoch;
  let raw: unknown;
  try { raw = wx.getStorageSync(KEY); } catch { return readFailure('read'); }
  if (epoch !== clearEpoch) return readFailure('conflict');
  const missing = raw === undefined || raw === null || raw === '';
  if (missing && storedSeen) return readFailure('conflict');
  if (!missing && (!raw || typeof raw !== 'object' || Array.isArray(raw))) return readFailure('invalid');
  let state: LocalState;
  try { state = missing ? defaultState() : normalizeState(raw as Record<string, any>); } catch { return readFailure('invalid'); }
  if (!missing) storedSeen = true;
  if (liveBudget) liveBudget.limit = state.limit;
  lastGood = clone(state);
  return { ok: true, epoch, source: missing ? 'missing' : 'stored', state: clone(state) };
}
// Compatibility projection for presentation only; never a permission or write base.
export function readState(): LocalState {
  const result = readStateChecked();
  return result.ok ? result.state : clone(lastGood ?? defaultState());
}
function mergedBudget(state: LocalState): LocalState | null {
  if (!liveBudget?.dirty) return state;
  if (!sameBudget(state.budget, liveBudget.base)) return null;
  return { ...state, budget: { ...liveBudget.budget } };
}
function writeState(s: LocalState, notify = true, trialHandled = false): boolean {
  try {
    const projected = trialFault && !trialHandled ? { ...s, theatreTrial: trialProjection(normalizeTrial(s.theatreTrial)) } : s;
    wx.setStorageSync(KEY, projected);
    if (trialFault) trialFault = false;
    storedSeen = true; lastGood = clone(projected);
    if (liveBudget) liveBudget.limit = projected.limit;
    if (liveBudget && sameBudget(projected.budget, liveBudget.budget)) {
      liveBudget.base = { ...projected.budget }; liveBudget.dirty = false;
    }
    return true;
  } catch {
    if (notify) wx.showToast({ title: "本机空间不足，记录未保存", icon: "none" });
    return false;
  }
}
function transact(update: (state: LocalState) => Partial<LocalState> | null | true): boolean {
  if (updating) return false;
  const checked = readStateChecked();
  if (!checked.ok) { wx.showToast({ title: '暂时读不到本机记录，请重试', icon: 'none' }); return false; }
  const state = mergedBudget(checked.state);
  if (!state) { readFailure('conflict'); wx.showToast({ title: '记录状态有变化，请重新打开', icon: 'none' }); return false; }
  updating = true;
  try {
    const patch = update(clone(state));
    if (patch === null || checked.epoch !== clearEpoch) return false;
    if (patch === true) return true;
    return writeState({ ...state, ...patch }, true, Object.prototype.hasOwnProperty.call(patch, 'theatreTrial'));
  } finally { updating = false; }
}
export type StatePatch = Partial<Omit<LocalState, 'budget'>>;
export function patchState(p: StatePatch | ((latest: LocalState) => StatePatch)) {
  return transact(state => typeof p === 'function' ? p(state) : p);
}
export function saveGarden(layout: GardenLayout): boolean {
  return transact(state => {
    const normalized = normalizeGarden(layout, state.stickers);
    return !Array.isArray(layout) || layout.length !== 9 || normalized.some((cell, i) => cell !== layout[i]) ? null : { gardenLayout: normalized };
  });
}
export function adultAccess() {
  const result = readStateChecked();
  return result.ok && !adultRevoked && result.state.adultUntil > Date.now();
}
export function grantAdult(): boolean {
  const saved = patchState({ adultUntil: Date.now() + 30 * 60_000 });
  if (saved) adultRevoked = false;
  return saved;
}
export function revokeAdult(): boolean {
  adultRevoked = true;
  return patchState({ adultUntil: 0 });
}
export function needAdult(result: CheckedState = readStateChecked()): boolean {
  if (!result.ok) { wx.showToast({ title: '暂时读不到授权状态，请重试', icon: 'none' }); return false; }
  if (!adultRevoked && result.state.adultUntil > Date.now()) return true;
  wx.reLaunch({ url: '/pages/family-home/family-home?gate=1' });
  return false;
}
export function readFamilySnapshot(active: boolean): FamilySnapshot {
  const checked = readStateChecked();
  if (!checked.ok) return checked;
  const now = Date.now(), state = mergedBudget(checked.state);
  if (!state) return readFailure('conflict');
  const prior = state.budget;
  const budget = tickBudget(budgetSessionStarted ? prior : { ...prior, active: null }, now, state.limit * 60_000);
  budgetSessionStarted = true;
  budget.active = active && budget.restUntil === 0 ? now : null;
  const notify = !liveBudget?.dirty, base = liveBudget?.dirty ? liveBudget.base : checked.state.budget;
  liveBudget = { budget: { ...budget }, base: { ...base }, limit: state.limit, dirty: true };
  const next = { ...state, budget: { ...budget } };
  const persisted = writeState(next, notify);
  return { ok: true, epoch: checked.epoch, state: clone(next), budget: { ...budget }, persisted };
}
export function childBudget(active: boolean): Budget | null {
  const result = readFamilySnapshot(active);
  return result.ok ? result.budget : null;
}
export const KNOWLEDGE_TOTAL = 2060;
export function readKnowledgeCounts(): { lit: number; mastered: number; total: number } {
  try {
    const raw = wx.getStorageSync("family-knowledge:v1") as { version?: unknown; cards?: Record<string, { level?: unknown }> } | undefined;
    if (!raw || raw.version !== 1 || !raw.cards || typeof raw.cards !== "object") {
      return { lit: 0, mastered: 0, total: KNOWLEDGE_TOTAL };
    }
    let lit = 0;
    let mastered = 0;
    for (const v of Object.values(raw.cards)) {
      if (v && typeof v === "object") {
        if (v.level === 2) { lit++; mastered++; }
        else if (v.level === 1) lit++;
      }
    }
    return { lit, mastered, total: KNOWLEDGE_TOTAL };
  } catch {
    return { lit: 0, mastered: 0, total: KNOWLEDGE_TOTAL };
  }
}
export function clearFamily() {
  if (!clearAvatar()) return false;
  try {
    wx.removeStorageSync(KEY);
    try { wx.removeStorageSync("family-knowledge:v1"); } catch { /* optional knowledge progress */ }
    try { wx.removeStorageSync("family-profile:v1"); } catch { /* optional profile meta */ }
    try { wx.removeStorageSync("family-playlab:v1"); } catch { /* optional play-lab stats */ }
    liveBudget = null; budgetSessionStarted = false; lastGood = null; storedSeen = false; adultRevoked = true;
    trialFault = false;
    ++clearEpoch;
  } catch {
    wx.showToast({ title: "清除失败，请重试", icon: "none" });
    return false;
  }
  return true;
}
export function addSticker(id: string) {
  return transact(state => state.stickers.includes(id) ? true : { stickers: [...state.stickers, id] });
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
  const saved = transact(state => {
    const next = reduceTrial(state.theatreTrial, event);
    if (!trialFault && JSON.stringify(next) === JSON.stringify(state.theatreTrial)) return true;
    return { theatreTrial: next };
  });
  if (!saved) trialFault = true;
  return saved;
}
export function setTheatreTrial(enabled: boolean, epoch: number): boolean {
  return saveTrialEvent({ type: enabled ? 'enable' : 'disable', date: theatreDate() }, epoch);
}
export function toggleTheatreTrial(epoch: number): boolean {
  if (epoch !== clearEpoch) return false;
  const saved = transact(state => ({ theatreTrial: reduceTrial(state.theatreTrial, { type: state.theatreTrial.enabled ? 'disable' : 'enable', date: theatreDate() }) }));
  if (!saved) trialFault = true;
  return saved;
}
export function theatreTrialEvent(event: TrialEvent, epoch: number): boolean {
  if (['enable', 'disable', 'confirmIntegrity', 'reportMissing'].includes(event.type)) return false;
  return saveTrialEvent(event, epoch);
}
export function confirmTheatreIntegrity(valid: boolean, epoch: number): boolean {
  return saveTrialEvent({ type: valid ? 'confirmIntegrity' : 'reportMissing', date: theatreDate() }, epoch);
}
