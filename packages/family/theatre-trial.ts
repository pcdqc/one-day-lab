/** Optional installation-local experiment; no platform, clock, or identity access. */
export const THEATRE_TRIAL_VERSION = 'theatre-r2' as const;
export const TRIAL_COUNT_LIMIT = 8;
export type TrialStatus = 'off' | 'waiting' | 'observing' | 'candidate' | 'mature' | 'missing';
export type TrialMissingReason = 'disabled' | 'withdrawn' | 'writeFailure' | 'dateInvalid' | 'dateReversed' | 'reported';
export type TrialActionKind = 'rehearsal' | 'variant' | 'alternative';
const reasons: readonly TrialMissingReason[] = ['disabled', 'withdrawn', 'writeFailure', 'dateInvalid', 'dateReversed', 'reported'];
export interface TheatreTrial {
  version: typeof THEATRE_TRIAL_VERSION;
  enabled: boolean;
  status: TrialStatus;
  firstOpened: boolean;
  firstCompleted: boolean;
  firstCompletedDate: string | null;
  lastDate: string | null;
  returnBits: number;
  started: number;
  completed: number;
  variantAttempts: number;
  alternativeAttempts: number;
  interruptions: number;
  missingReason: TrialMissingReason | null;
  missingReasonBits: number;
  integrityConfirmed: boolean;
  round: number;
  roundCompleted: boolean;
  roundActionBits: number;
}
export type TrialEvent =
  | { type: 'enable' | 'disable' | 'withdraw' | 'observe' | 'confirmIntegrity' | 'reportMissing' | 'writeFailure'; date: string }
  | { type: 'roundStart' | 'roundComplete'; date: string; round: number }
  | { type: 'roundAction'; date: string; round: number; kind?: TrialActionKind };
export function createTrial(): TheatreTrial {
  return { version: THEATRE_TRIAL_VERSION, enabled: false, status: 'off', firstOpened: false,
    firstCompleted: false, firstCompletedDate: null, lastDate: null, returnBits: 0,
    started: 0, completed: 0, variantAttempts: 0, alternativeAttempts: 0, interruptions: 0,
    missingReason: null, missingReasonBits: 0, integrityConfirmed: false,
    round: 0, roundCompleted: false, roundActionBits: 0 };
}
function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false;
  if (!Object.values(Object.getOwnPropertyDescriptors(value)).every(d => 'value' in d)) return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype === null || prototype === Object.prototype) return true;
  // wx storage/test VMs can return another realm's ordinary JSON objects.
  // Check the native Object constructor's own prototype, without invoking getters.
  if (Object.getPrototypeOf(prototype) !== null) return false;
  const constructor = Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value;
  return typeof constructor === 'function'
    && Object.getOwnPropertyDescriptor(constructor, 'name')?.value === 'Object'
    && Object.getOwnPropertyDescriptor(constructor, 'prototype')?.value === prototype
    && /\{\s*\[native code\]\s*\}/.test(Function.prototype.toString.call(constructor));
}
const own = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key);
function integer(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}
/** Gregorian day ordinal, independent of time zones and DST. */
function day(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const year = Number(value.slice(0, 4)), month = Number(value.slice(5, 7)), date = Number(value.slice(8));
  if (year < 1 || month < 1 || month > 12) return null;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const lengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (date < 1 || date > lengths[month - 1]!) return null;
  const prior = year - 1;
  return prior * 365 + Math.floor(prior / 4) - Math.floor(prior / 100) + Math.floor(prior / 400)
    + lengths.slice(0, month - 1).reduce((sum, n) => sum + n, 0) + date;
}
export function normalizeTrial(value: unknown): TheatreTrial {
  const fallback = createTrial();
  if (!record(value) || value.version !== THEATRE_TRIAL_VERSION) return fallback;
  for (const key of Object.keys(fallback)) if (!own(value, key)) return fallback;
  for (const key of ['enabled', 'firstOpened', 'firstCompleted', 'integrityConfirmed', 'roundCompleted']) {
    if (typeof value[key] !== 'boolean') return fallback;
  }
  if (!['off', 'waiting', 'observing', 'candidate', 'mature', 'missing'].includes(value.status as string)) return fallback;
  for (const key of ['started', 'completed', 'variantAttempts', 'alternativeAttempts', 'interruptions']) {
    if (!integer(value[key], TRIAL_COUNT_LIMIT)) return fallback;
  }
  if (!integer(value.returnBits, 127) || !integer(value.round, Number.MAX_SAFE_INTEGER)
    || !integer(value.roundActionBits, 7) || !integer(value.missingReasonBits, 63)) return fallback;
  if (value.missingReason !== null && !reasons.includes(value.missingReason as TrialMissingReason)) return fallback;
  for (const key of ['firstCompletedDate', 'lastDate']) if (value[key] !== null && day(value[key]) === null) return fallback;
  // Project only the closed schema, including when reading an object with unknown fields.
  const state = Object.fromEntries(Object.keys(fallback).map(key => [key, value[key]])) as unknown as TheatreTrial;
  const window = ['observing', 'candidate', 'mature'].includes(state.status);
  if (state.status === 'off' && Object.keys(fallback).some(key => value[key] !== fallback[key as keyof TheatreTrial])) return fallback;
  if (state.completed > state.started || state.firstOpened !== (state.started > 0)
    || state.firstCompleted !== (state.completed > 0)
    || (state.round === 0 && state.roundActionBits !== 0)
    || (state.lastDate === null && state.started > 0)
    || (state.firstCompletedDate === null && state.returnBits !== 0)
    || (state.started > 0 && state.round === 0)
    || (state.firstCompletedDate !== null && (!state.firstCompleted || state.lastDate === null
      || day(state.firstCompletedDate)! > day(state.lastDate)!))
    || (window && (state.firstCompletedDate === null || state.missingReason !== null))
    || (['waiting', 'off'].includes(state.status) && (state.firstCompletedDate !== null || state.returnBits !== 0))
    || (state.status === 'off' && state.enabled)
    || (['waiting', 'observing', 'candidate'].includes(state.status) && !state.enabled)
    || (state.status === 'missing' && (state.enabled || state.missingReason === null))
    || (state.integrityConfirmed !== (state.status === 'mature'))
    || (state.missingReason !== null && !(state.missingReasonBits & (1 << reasons.indexOf(state.missingReason))))
    || (['candidate', 'mature'].includes(state.status) && day(state.lastDate)! - day(state.firstCompletedDate)! < 8)
    || (state.status === 'observing' && day(state.lastDate)! - day(state.firstCompletedDate)! >= 8)) return fallback;
  return state;
}
const increment = (value: number): number => Math.min(TRIAL_COUNT_LIMIT, value + 1);
function missing(state: TheatreTrial, reason: TrialMissingReason): TheatreTrial {
  return { ...state, enabled: false, status: 'missing', integrityConfirmed: false,
    missingReason: reason, missingReasonBits: state.missingReasonBits | (1 << reasons.indexOf(reason)),
    interruptions: state.status === 'missing' ? state.interruptions : increment(state.interruptions),
    roundCompleted: true, roundActionBits: 0 };
}
export function reduceTrial(value: TheatreTrial, event: TrialEvent): TheatreTrial {
  let state = normalizeTrial(value);
  if (!record(event) || !own(event, 'type') || !own(event, 'date')) return state;
  const types = ['enable', 'disable', 'withdraw', 'observe', 'confirmIntegrity', 'reportMissing', 'writeFailure', 'roundStart', 'roundAction', 'roundComplete'];
  if (!types.includes(event.type)) return state;
  if (event.type === 'writeFailure') return missing(state, 'writeFailure');
  if (event.type === 'reportMissing') return state.status === 'off' ? state : missing(state, 'reported');
  if (event.type === 'disable' || event.type === 'withdraw') {
    if (!state.enabled) return state;
    if (state.status === 'mature') return { ...state, enabled: false, roundCompleted: true };
    return missing(state, event.type === 'disable' ? 'disabled' : 'withdrawn');
  }
  if (!state.enabled && event.type !== 'enable') return state;
  // Reject delayed/pre-consent rounds before they can change any dates or counters.
  if (event.type === 'roundStart' || event.type === 'roundAction' || event.type === 'roundComplete') {
    if (!own(event, 'round') || !integer(event.round, Number.MAX_SAFE_INTEGER) || event.round === 0) return state;
    if (event.type === 'roundStart' ? event.round <= state.round : event.round !== state.round || state.roundCompleted) return state;
  }
  if (event.type === 'roundAction' && event.kind !== undefined && !['rehearsal', 'variant', 'alternative'].includes(event.kind)) return state;
  const today = day(event.date);
  if (today === null) return missing(state, 'dateInvalid');
  if (state.lastDate !== null && today < day(state.lastDate)!) return missing(state, 'dateReversed');
  if (event.type === 'enable') {
    if (state.enabled || state.status === 'mature') return state;
    return { ...state, enabled: true, status: 'waiting', firstCompletedDate: null, returnBits: 0,
      lastDate: event.date, missingReason: null, integrityConfirmed: false, roundCompleted: true, roundActionBits: 0 };
  }
  // Confirmed history is frozen. A known write failure/report remains able to invalidate it.
  if (state.status === 'mature') return state;
  state = { ...state, lastDate: event.date };
  if (state.status === 'observing' && today - day(state.firstCompletedDate)! >= 8) state.status = 'candidate';
  if (event.type === 'confirmIntegrity') return state.status === 'candidate'
    ? { ...state, status: 'mature', integrityConfirmed: true, roundCompleted: true } : state;
  if (state.status === 'candidate' || event.type === 'observe') return state;
  if (event.type === 'roundStart') return { ...state, round: event.round, roundCompleted: false,
    roundActionBits: 0, firstOpened: true, started: increment(state.started) };
  if (event.type === 'roundAction') {
    const kind = event.kind ?? 'rehearsal';
    const bit = 1 << ['rehearsal', 'variant', 'alternative'].indexOf(kind);
    if (state.roundActionBits & bit) return state;
    const elapsed = state.firstCompletedDate === null ? 0 : today - day(state.firstCompletedDate)!;
    return { ...state, roundActionBits: state.roundActionBits | bit,
      returnBits: state.roundActionBits === 0 && elapsed >= 1 && elapsed <= 7 ? state.returnBits | (1 << (elapsed - 1)) : state.returnBits,
      variantAttempts: kind === 'variant' ? increment(state.variantAttempts) : state.variantAttempts,
      alternativeAttempts: kind === 'alternative' ? increment(state.alternativeAttempts) : state.alternativeAttempts };
  }
  if (event.type === 'roundComplete') return { ...state, completed: increment(state.completed), firstCompleted: true,
    firstCompletedDate: state.firstCompletedDate ?? event.date, status: 'observing', roundCompleted: true };
  return state;
}
export function trialSummary(value: unknown) {
  const state = normalizeTrial(value);
  const eligible = state.status === 'mature' && state.integrityConfirmed;
  return { enabled: state.enabled, status: state.status, started: state.started, completed: state.completed,
    firstOpened: state.firstOpened, firstCompleted: state.firstCompleted, firstCompletedDate: state.firstCompletedDate,
    waiting: Number(state.status === 'waiting'), observing: Number(state.status === 'observing'),
    candidate: Number(state.status === 'candidate'), mature: Number(eligible), matureValid: Number(eligible), eligible,
    missing: Number(state.status === 'missing'), returnBits: state.returnBits,
    returned: eligible && state.returnBits !== 0 ? 1 : 0, denominator: eligible ? 1 : 0,
    returnObserved: state.returnBits !== 0, variantAttempts: state.variantAttempts,
    alternativeAttempts: state.alternativeAttempts, interruptions: state.interruptions, missingReason: state.missingReason,
    missingReasons: reasons.filter((_, index) => (state.missingReasonBits & (1 << index)) !== 0) };
}
