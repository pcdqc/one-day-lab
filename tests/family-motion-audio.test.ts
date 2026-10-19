import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createMotionAudio, type MotionAudioContext } from '../packages/family/motion-audio.ts';

type Context = MotionAudioContext & { fire(): void; plays: number; stops: number; deaths: number };
function harness(fault?: string, backgroundMelody?: boolean) {
  const contexts: Context[] = [];
  const failures: number[] = [];
  const events: string[] = [];
  let callback: (() => void) | undefined;
  const audio = createMotionAudio({
    backgroundMelody,
    createContext() {
      if (fault === 'create') throw Error('create');
      let ownCallback: (() => void) | undefined;
      const context: Context = {
        src: '', loop: false, volume: 0, autoplay: true, obeyMuteSwitch: false,
        plays: 0, stops: 0, deaths: 0,
        play() { events.push(`play${contexts.indexOf(context)}`); this.plays++; if (fault === 'play') throw Error('play'); },
        stop() { events.push(`stop${contexts.indexOf(context)}`); this.stops++; if (fault === 'stop') throw Error('stop'); },
        destroy() { events.push(`destroy${contexts.indexOf(context)}`); this.deaths++; if (fault === 'destroy') throw Error('destroy'); },
        onError(cb) { ownCallback = cb; callback = cb; if (fault === 'register') throw Error('register'); if (fault === 'sync-error' || fault === 'sync-error-throw') cb(); if (fault === 'sync-error-throw') throw Error('after callback'); },
        fire() { ownCallback?.(); },
      };
      if (fault?.startsWith('set:')) Object.defineProperty(context, fault.slice(4), { set() { throw Error('assignment'); } });
      contexts.push(context);
      return context;
    },
    onFailure(run) { failures.push(run); if (fault === 'report') throw Error('report'); },
  });
  return { audio, contexts, failures, events, setFault(value?: string) { fault = value; }, lateError() { callback?.(); } };
}

test('default muted; enabling is silent; only explicit valid start plays, same run is idempotent', () => {
  const { audio, contexts } = harness();
  audio.start(1); audio.beat('clap', 1);
  assert.equal(contexts.length, 0);
  audio.setEnabled(true);
  assert.equal(contexts.length, 0);
  for (const invalid of [NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) audio.start(invalid);
  assert.equal(contexts.length, 0);
  audio.start(1); audio.start(1);
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].src, '/assets/family-audio/melody.wav');
  assert.equal(contexts[0].autoplay, false);
  assert.equal(contexts[0].obeyMuteSwitch, true);
  assert.equal(contexts[0].loop, true);
  assert.ok(contexts[0].volume > 0 && contexts[0].volume < 1);
  audio.stop(); audio.start(1);
  assert.equal(contexts.length, 1);
});

test('one melody and one effect; replacing effect disposes before creating/playing next', () => {
  const { audio, contexts, events } = harness();
  audio.setEnabled(true); audio.start(1); audio.beat('clap', 1); audio.beat('wave', 1);
  assert.equal(contexts.length, 3);
  assert.equal(contexts[0].stops, 0);
  assert.equal(contexts[1].stops, 1); assert.equal(contexts[1].deaths, 1);
  assert.deepEqual(events, ['play0', 'play1', 'stop1', 'destroy1', 'play2']);
  assert.equal(contexts[2].loop, false);
  audio.beat('palms', 0); audio.beat('bogus' as never, 1);
  assert.equal(contexts.length, 3);
  audio.beat('palms', 1);
  assert.equal(contexts[3].src, '/assets/family-audio/palms.wav');
});

test('turning off immediately stops both; strict preference does not play; explicit next run restores', () => {
  const { audio, contexts } = harness();
  audio.setEnabled('yes' as never); audio.start(1); assert.equal(contexts.length, 0);
  audio.setEnabled(true); audio.start(1); audio.beat('clap', 1);
  audio.setEnabled(false);
  assert.ok(contexts.every(c => c.stops === 1 && c.deaths === 1));
  audio.setEnabled(true); audio.beat('wave', 1); audio.start(1);
  assert.equal(contexts.length, 2);
  audio.start(2); assert.equal(contexts.length, 3);
});

test('old context and run errors cannot affect current melody/effect', () => {
  const { audio, contexts, failures } = harness();
  audio.setEnabled(true); audio.start(1); audio.beat('clap', 1);
  audio.beat('wave', 1); contexts[1].fire(); assert.deepEqual(failures, []);
  audio.start(2);
  contexts[0].fire(); contexts[2].fire(); audio.beat('clap', 1);
  assert.deepEqual(failures, []); assert.equal(contexts.length, 4);
  assert.equal(contexts[3].stops, 0);
  contexts[3].fire(); contexts[3].fire();
  assert.deepEqual(failures, [2]);
  audio.beat('clap', 2); audio.start(2); assert.equal(contexts.length, 4);
  audio.start(3); assert.equal(contexts.length, 5);
});

for (const fault of ['create', 'set:src', 'set:loop', 'set:volume', 'set:autoplay', 'set:obeyMuteSwitch', 'register', 'sync-error', 'sync-error-throw', 'play']) {
  test(`start failure ${fault} is contained, reported once, and beats do not retry`, () => {
    const { audio, contexts, failures } = harness(fault);
    audio.setEnabled(true);
    assert.doesNotThrow(() => audio.start(1));
    assert.deepEqual(failures, [1]);
    const count = contexts.length;
    audio.beat('clap', 1); audio.start(1);
    assert.equal(contexts.length, count);
    for (const c of contexts) { c.fire(); assert.equal(c.deaths, 1); }
    assert.deepEqual(failures, [1]);
    audio.start(2); assert.deepEqual(failures, [1, 2]);
  });
}

for (const fault of ['create', 'set:src', 'set:loop', 'set:volume', 'set:autoplay', 'set:obeyMuteSwitch', 'register', 'sync-error', 'sync-error-throw', 'play']) {
  test(`effect failure ${fault} stops melody, degrades once and permits next new run`, () => {
    const { audio, contexts, failures, setFault } = harness();
    audio.setEnabled(true); audio.start(1); setFault(fault);
    assert.doesNotThrow(() => audio.beat('clap', 1));
    assert.deepEqual(failures, [1]);
    assert.ok(contexts.every(c => c.stops === 1 && c.deaths === 1));
    const count = contexts.length;
    audio.beat('wave', 1); audio.start(1); assert.equal(contexts.length, count);
    setFault(); audio.start(2); assert.equal(contexts.length, count + 1);
  });
}

for (const fault of ['stop', 'destroy']) {
  test(`effect cleanup ${fault} degrades the entire current run and still attempts all cleanup`, () => {
    const { audio, contexts, failures } = harness(fault);
    audio.setEnabled(true); audio.start(1); audio.beat('clap', 1);
    assert.doesNotThrow(() => audio.beat('wave', 1));
    assert.deepEqual(failures, [1]); assert.equal(contexts.length, 2);
    assert.ok(contexts.every(c => c.stops === 1 && c.deaths === 1));
    audio.beat('clap', 1); assert.equal(contexts.length, 2);
  });
  test(`public stop/destroy ${fault} throw is contained and late errors are stale`, () => {
    const { audio, contexts, failures } = harness(fault);
    audio.setEnabled(true); audio.start(1); audio.beat('wave', 1);
    assert.doesNotThrow(() => audio.stop());
    contexts.forEach(c => c.fire()); assert.deepEqual(failures, []);
    audio.start(2);
    assert.doesNotThrow(() => audio.destroy());
    contexts.forEach(c => c.fire()); assert.deepEqual(failures, []);
    const count = contexts.length;
    audio.destroy(); audio.stop(); audio.setEnabled(true); audio.start(3); audio.beat('clap', 3);
    assert.equal(contexts.length, count);
    assert.ok(contexts.every(c => c.deaths === 1));
  });
  test(`new start stops after prior run cleanup ${fault} failure`, () => {
    const { audio, contexts, failures } = harness(fault);
    audio.setEnabled(true); audio.start(1); audio.start(2);
    assert.equal(contexts.length, 1); assert.deepEqual(failures, [2]);
  });
}

test('without background melody, start is silent and each beat plays one finite effect after cleanup', () => {
  const { audio, contexts, events, failures } = harness(undefined, false);
  audio.setEnabled(true); audio.start(1); audio.start(1);
  assert.equal(contexts.length, 0); assert.deepEqual(failures, []);
  audio.beat('wave', 0); audio.beat('bogus' as never, 1);
  assert.equal(contexts.length, 0);
  audio.beat('wave', 1);
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].src, '/assets/family-audio/wave.wav');
  assert.equal(contexts[0].loop, false); assert.equal(contexts[0].plays, 1);
  assert.equal(contexts[0].autoplay, false); assert.equal(contexts[0].obeyMuteSwitch, true);
  assert.equal(contexts[0].volume, 0.34);
  audio.beat('clap', 1);
  assert.equal(contexts.length, 2);
  assert.equal(contexts[1].src, '/assets/family-audio/clap.wav');
  assert.equal(contexts[1].loop, false); assert.equal(contexts[1].plays, 1);
  assert.deepEqual(events, ['play0', 'stop0', 'destroy0', 'play1']);
});

test('without background melody, obsolete effects and runs cannot fail a newer session', () => {
  const { audio, contexts, failures } = harness(undefined, false);
  audio.setEnabled(true); audio.start(1); audio.beat('wave', 1); audio.beat('clap', 1);
  contexts[0].fire(); assert.deepEqual(failures, []);
  audio.start(2);
  contexts[1].fire(); audio.beat('wave', 1);
  assert.equal(contexts.length, 2); assert.deepEqual(failures, []);
  audio.beat('wave', 2); contexts[2].fire(); contexts[2].fire();
  assert.deepEqual(failures, [2]);
  audio.beat('clap', 2); audio.start(2); assert.equal(contexts.length, 3);
  audio.start(3); audio.beat('clap', 3); assert.equal(contexts.length, 4);
  assert.equal(contexts[3].stops, 0);
});

test('without background melody, mute then unmute cannot revive the same run, even before its first beat', () => {
  const { audio, contexts } = harness(undefined, false);
  audio.setEnabled(true); audio.start(1); audio.setEnabled(false); audio.setEnabled(true);
  audio.start(1); audio.beat('wave', 1); assert.equal(contexts.length, 0);
  audio.start(2); audio.beat('wave', 2); audio.setEnabled(false);
  assert.equal(contexts[0].stops, 1); assert.equal(contexts[0].deaths, 1);
  audio.setEnabled(true); audio.start(2); audio.beat('clap', 2);
  assert.equal(contexts.length, 1);
  audio.start(3); audio.beat('clap', 3); assert.equal(contexts.length, 2);
});

for (const fault of ['create', 'set:src', 'set:loop', 'set:volume', 'set:autoplay', 'set:obeyMuteSwitch', 'register', 'sync-error', 'sync-error-throw', 'play']) {
  test(`without background melody, first beat failure ${fault} degrades once without retry until a new run`, () => {
    const { audio, contexts, failures, setFault } = harness(fault, false);
    audio.setEnabled(true); audio.start(1);
    assert.equal(contexts.length, 0); assert.deepEqual(failures, []);
    assert.doesNotThrow(() => audio.beat('wave', 1));
    assert.deepEqual(failures, [1]);
    const count = contexts.length;
    audio.beat('clap', 1); audio.start(1);
    assert.equal(contexts.length, count);
    for (const context of contexts) { context.fire(); assert.equal(context.deaths, 1); }
    assert.deepEqual(failures, [1]);
    setFault(); audio.start(2); assert.equal(contexts.length, count);
    audio.beat('clap', 2); assert.equal(contexts.length, count + 1);
    assert.equal(contexts[count].plays, 1);
  });
}

for (const fault of ['stop', 'destroy']) {
  test(`without background melody, effect cleanup ${fault} failure degrades the run and a new run recovers`, () => {
    const { audio, contexts, failures, setFault } = harness(fault, false);
    audio.setEnabled(true); audio.start(1); audio.beat('wave', 1);
    assert.doesNotThrow(() => audio.beat('clap', 1));
    assert.deepEqual(failures, [1]); assert.equal(contexts.length, 1);
    assert.equal(contexts[0].stops, 1); assert.equal(contexts[0].deaths, 1);
    contexts[0].fire(); audio.beat('clap', 1); audio.start(1);
    assert.deepEqual(failures, [1]); assert.equal(contexts.length, 1);
    setFault(); audio.start(2); audio.beat('clap', 2);
    assert.equal(contexts.length, 2); assert.equal(contexts[1].plays, 1);
  });
  test(`without background melody, new start reports prior cleanup ${fault} failure before any beat`, () => {
    const { audio, contexts, failures, setFault } = harness(fault, false);
    audio.setEnabled(true); audio.start(1); audio.beat('wave', 1);
    assert.doesNotThrow(() => audio.start(2));
    assert.deepEqual(failures, [2]); assert.equal(contexts.length, 1);
    assert.equal(contexts[0].stops, 1); assert.equal(contexts[0].deaths, 1);
    contexts[0].fire(); audio.beat('clap', 2); audio.start(2);
    assert.deepEqual(failures, [2]); assert.equal(contexts.length, 1);
    setFault(); audio.start(3); audio.beat('clap', 3);
    assert.equal(contexts.length, 2); assert.equal(contexts[1].plays, 1);
  });
}

test('failure reporting throws safely; adapter exposes no game progression callback', () => {
  const { audio, contexts } = harness('report');
  audio.setEnabled(true); audio.start(1);
  assert.doesNotThrow(() => contexts[0].fire());
  assert.deepEqual(Object.keys(audio).sort(), ['beat', 'destroy', 'setEnabled', 'start', 'stop']);
  // No onEnded/onCanplay hook exists in this minimal adapter; timing belongs to the Page.
  assert.equal(contexts[0].plays, 1);
});

test('actual local PCM WAVs and rights hashes match the explicit four-file budget', async () => {
  const base = new URL('../miniprogram/src/assets/family-audio/', import.meta.url);
  const rights = JSON.parse(await readFile(new URL('rights.json', base), 'utf8'));
  assert.deepEqual(rights.files.map((f: { name: string }) => f.name), ['melody.wav', 'clap.wav', 'wave.wav', 'palms.wav']);
  let bytes = 0;
  for (const file of rights.files) {
    const data = await readFile(new URL(file.name, base));
    assert.equal(data.toString('ascii', 0, 4), 'RIFF'); assert.equal(data.toString('ascii', 8, 12), 'WAVE');
    assert.equal(data.toString('ascii', 12, 16), 'fmt '); assert.equal(data.toString('ascii', 36, 40), 'data');
    assert.equal(data.readUInt32LE(4), data.length - 8); assert.equal(data.readUInt32LE(16), 16);
    assert.equal(data.readUInt16LE(20), 1); assert.equal(data.readUInt16LE(22), 1);
    assert.equal(data.readUInt32LE(24), 8000); assert.equal(data.readUInt32LE(28), 16000);
    assert.equal(data.readUInt16LE(32), 2); assert.equal(data.readUInt16LE(34), 16);
    assert.equal(data.readUInt32LE(40), data.length - 44);
    assert.equal((data.length - 44) / 16000, file.durationSeconds);
    assert.equal(data.length, file.bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'), file.sha256);
    let peak = 0; let energy = 0;
    for (let i = 44; i < data.length; i += 2) { const value = data.readInt16LE(i); peak = Math.max(peak, Math.abs(value)); energy += value * value; }
    assert.ok(energy > 0); assert.ok(peak <= Math.ceil(32767 * 0.8));
    assert.equal(data.readInt16LE(44), 0);
    bytes += data.length;
  }
  assert.equal(bytes, rights.validation.totalAudioBytes); assert.ok(bytes <= 128 * 1024);
  assert.equal(rights.humanRightsReview.status, 'pending'); assert.equal(rights.humanRightsReview.reviewer, null);
  assert.equal(rights.authorship.aiAssisted, true); assert.equal(rights.authorship.thirdPartyRecordingsUsed, false);
  assert.equal(rights.authorship.realHumanVoicesUsed, false);
  assert.equal(rights.validation.nativePlayback, 'pending'); assert.equal(rights.validation.listeningReview, 'pending');
});
