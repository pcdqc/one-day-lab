import type { MoveId } from './motion.ts';

/** The Page supplies its native adapter; this module has no wx or game-state access. */
export interface MotionAudioContext {
  src: string;
  loop: boolean;
  volume: number;
  autoplay: boolean;
  obeyMuteSwitch: boolean;
  play(): void;
  stop(): void;
  destroy(): void;
  onError(callback: (error?: unknown) => void): void;
}
export interface MotionAudioOptions {
  createContext(): MotionAudioContext;
  backgroundMelody?: boolean;
  onFailure?(run: number): void;
}
export interface MotionAudio {
  setEnabled(enabled: boolean): void;
  start(run: number): void;
  beat(move: MoveId, run: number): void;
  stop(): void;
  destroy(): void;
}

type Session = { run: number; melody?: MotionAudioContext; effect?: MotionAudioContext };
const resourceRoot = '/assets/family-audio/';

export function createMotionAudio(options: MotionAudioOptions): MotionAudio {
  let enabled = false;
  let destroyed = false;
  let current: Session | undefined;
  let lastRun: number | undefined;

  // Invalidate identities before native cleanup: even synchronous native callbacks are stale.
  function dispose(context: MotionAudioContext | undefined): boolean {
    if (!context) return true;
    let ok = true;
    try { context.stop(); } catch { ok = false; }
    try { context.destroy(); } catch { ok = false; }
    return ok;
  }
  function halt(): boolean {
    const session = current;
    current = undefined;
    if (!session) return true;
    const { melody, effect } = session;
    session.melody = session.effect = undefined;
    const effectOk = dispose(effect);
    const melodyOk = dispose(melody);
    return effectOk && melodyOk;
  }
  function stop(): void { halt(); }
  function fail(session: Session): void {
    if (current !== session || destroyed) return;
    stop();
    try { options.onFailure?.(session.run); } catch { /* UI reporting cannot escape. */ }
  }
  function create(session: Session, kind: 'melody' | 'effect', name: string): void {
    let context: MotionAudioContext | undefined;
    try {
      context = options.createContext();
      // A factory may re-enter the adapter; never attach to an obsolete session.
      if (current !== session || destroyed) { dispose(context); return; }
      session[kind] = context;
      context.autoplay = false;
      context.obeyMuteSwitch = true;
      context.loop = kind === 'melody';
      context.volume = kind === 'melody' ? 0.24 : 0.34;
      context.src = `${resourceRoot}${name}.wav`;
      const ownContext = context;
      context.onError(() => {
        if (current === session && session[kind] === ownContext) fail(session);
      });
      // onError registration can invoke its callback synchronously.
      if (current === session && session[kind] === context) context.play();
    } catch {
      if (current === session) fail(session);
    }
  }
  return {
    setEnabled(value: boolean): void {
      if (destroyed || typeof value !== 'boolean') return;
      enabled = value;
      if (!enabled) stop();
    },
    start(run: number): void {
      if (destroyed || !enabled || !Number.isSafeInteger(run) || run === lastRun) return;
      const cleanupOk = halt();
      lastRun = run;
      const session: Session = { run };
      current = session;
      if (!cleanupOk) fail(session);
      else if (options.backgroundMelody !== false) create(session, 'melody', 'melody');
    },
    beat(move: MoveId, run: number): void {
      const session = current;
      if (destroyed || !enabled || !session || session.run !== run ||
          (move !== 'clap' && move !== 'wave' && move !== 'palms')) return;
      const oldEffect = session.effect;
      session.effect = undefined;
      if (!dispose(oldEffect)) { fail(session); return; }
      if (current === session) create(session, 'effect', move);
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
