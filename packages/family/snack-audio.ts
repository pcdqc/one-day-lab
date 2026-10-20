import type { MotionAudioContext } from './motion-audio.ts';
import { SNACK_PHRASE_KEYS, type SnackPhraseKey } from './snack-reactions.ts';

export interface SnackAudioOptions {
  createContext(): MotionAudioContext;
  onFailure?(run: number): void;
}
export interface SnackAudio {
  setEnabled(enabled: boolean): void;
  play(phrase: SnackPhraseKey, run: number): void;
  stop(): void;
  destroy(): void;
}
export function snackAudioPath(phrase: SnackPhraseKey): string | null {
  return SNACK_PHRASE_KEYS.includes(phrase) ? `/assets/snack-audio/${phrase}.wav` : null;
}
type Session = { run: number; context?: MotionAudioContext };
/** One finite local effect; no timers, queues, native progression callbacks or game access. */
export function createSnackAudio(options: SnackAudioOptions): SnackAudio {
  let enabled = false;
  let destroyed = false;
  let lastRun = -1;
  let epoch = 0;
  let current: Session | undefined;
  function dispose(context?: MotionAudioContext): boolean {
    if (!context) return true;
    let ok = true;
    try { context.stop(); } catch { ok = false; }
    try { context.destroy(); } catch { ok = false; }
    return ok;
  }
  function halt(): boolean {
    const old = current;
    current = undefined;
    if (!old) return true;
    const context = old.context;
    old.context = undefined;
    return dispose(context);
  }
  function stop(): void { epoch++; halt(); }
  function fail(session: Session): void {
    if (current !== session || destroyed) return;
    const ownEpoch = ++epoch;
    halt();
    // Cleanup may synchronously start a newer run; an old failure cannot touch its UI.
    if (epoch !== ownEpoch || destroyed) return;
    try { options.onFailure?.(session.run); } catch { /* reporting is isolated */ }
  }
  return {
    setEnabled(value): void {
      if (destroyed || typeof value !== 'boolean') return;
      enabled = value;
      if (!enabled) stop();
    },
    play(phrase, run): void {
      const path = snackAudioPath(phrase);
      if (destroyed || !enabled || !path || !Number.isSafeInteger(run) || run < 0 || run <= lastRun) return;
      lastRun = run;
      const ownEpoch = ++epoch;
      const cleaned = halt();
      if (ownEpoch !== epoch || destroyed || !enabled) return;
      const session: Session = { run };
      current = session;
      if (!cleaned) { fail(session); return; }
      const active = (): boolean => current === session && epoch === ownEpoch && enabled && !destroyed;
      let context: MotionAudioContext;
      try {
        context = options.createContext();
        if (!active()) { dispose(context); return; }
        session.context = context;
        // Each native property setter may re-enter this adapter.
        context.autoplay = false; if (!active()) return;
        context.obeyMuteSwitch = true; if (!active()) return;
        context.loop = false; if (!active()) return;
        context.volume = 0.34; if (!active()) return;
        context.src = path; if (!active()) return;
        context.onError(() => { if (active() && session.context === context) fail(session); });
        if (active()) context.play();
      } catch { if (active()) fail(session); }
    },
    stop,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      enabled = false;
      stop();
    },
  };
}
