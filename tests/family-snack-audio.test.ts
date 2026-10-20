import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createSnackAudio, snackAudioPath, type SnackAudio } from '../packages/family/snack-audio.ts';
import { SNACK_PHRASE_KEYS, type SnackPhraseKey } from '../packages/family/snack-reactions.ts';
import type { MotionAudioContext } from '../packages/family/motion-audio.ts';
// Snapshot every source asset before importing the generator: importing must not rewrite even identical bytes.
const assetRoot = new URL('../miniprogram/src/assets/snack-audio/', import.meta.url);
const assetNames = await readdir(assetRoot);
const importMtimes = await Promise.all(assetNames.map(async name => (await stat(new URL(name, assetRoot), { bigint: true })).mtimeNs));
// @ts-expect-error No declaration shim is needed for this test-only standard-library .mjs CLI.
const { synthesizePhrase, synthesizeBeat, createSnackAudioAssets, createSnackAudioRights, PHRASE_KEYS } = await import('../scripts/generate-snack-audio.mjs');
type Context = MotionAudioContext & { fire(): void; plays: number; stops: number; deaths: number; assignments: string[] };
function harness(initialFault?: string) {
  let fault = initialFault;
  let hook: ((point: string, context?: Context) => void) | undefined;
  const contexts: Context[] = [];
  const failures: number[] = [];
  const events: string[] = [];
  const audio = createSnackAudio({ createContext() {
    hook?.('create');
    if (fault === 'create') throw Error('factory');
    let callback: (() => void) | undefined;
    const context: Context = { src: '', loop: false, volume: 0, autoplay: true, obeyMuteSwitch: false,
      plays: 0, stops: 0, deaths: 0, assignments: [],
      play() { this.plays++; events.push(`play${contexts.indexOf(this)}`); hook?.('play', this); if (fault === 'play') throw Error('play'); },
      stop() { this.stops++; events.push(`stop${contexts.indexOf(this)}`); hook?.('stop', this); if (fault === 'stop') throw Error('stop'); },
      destroy() { this.deaths++; events.push(`destroy${contexts.indexOf(this)}`); hook?.('destroy', this); if (fault === 'destroy') throw Error('destroy'); },
      onError(cb) { callback = cb; hook?.('register', this); if (fault === 'register') throw Error('register'); if (fault === 'sync-error' || fault === 'sync-error-throw') cb(); if (fault === 'sync-error-throw') throw Error('sync'); },
      fire() { callback?.(); },
    };
    for (const property of ['src', 'loop', 'volume', 'autoplay', 'obeyMuteSwitch'] as const) {
      let value: unknown = context[property];
      Object.defineProperty(context, property, { get() { return value; }, set(next) {
        context.assignments.push(property); value = next; hook?.(`set:${property}`, context);
        if (fault === `set:${property}`) throw Error(property);
      } });
    }
    contexts.push(context); return context;
  }, onFailure(run) { failures.push(run); hook?.('failure'); if (fault === 'report') throw Error('report'); } });
  return { audio, contexts, failures, events, setFault(next?: string) { fault = next; }, setHook(next?: typeof hook) { hook = next; } };
}
test('strict default mute, silent enable, closed local paths and monotonic idempotent runs', () => {
  const { audio, contexts } = harness();
  audio.play('a', 0); audio.setEnabled('yes' as never); audio.play('a', 0); assert.equal(contexts.length, 0);
  audio.setEnabled(true); assert.equal(contexts.length, 0);
  for (const run of [NaN, Infinity, -1, 0.5, Number.MAX_SAFE_INTEGER + 1]) audio.play('a', run);
  for (const key of ['', 'aaaa', '../a', 'https://host/a.wav', '__proto__', null, {}]) { audio.play(key as never, 0); assert.equal(snackAudioPath(key as never), null); }
  assert.equal(contexts.length, 0);
  audio.play('a', 0); audio.play('s', 0);
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].src, '/assets/snack-audio/a.wav');
  assert.equal(contexts[0].loop, false); assert.equal(contexts[0].autoplay, false); assert.equal(contexts[0].obeyMuteSwitch, true);
  assert.equal(contexts[0].volume, 0.34); assert.equal(contexts[0].plays, 1);
  audio.stop(); audio.play('a', 0); assert.equal(contexts.length, 1);
  audio.play('asa', 2); audio.play('a', 1); assert.equal(contexts.length, 2);
  audio.setEnabled(false); audio.setEnabled(true); audio.play('s', 2); assert.equal(contexts.length, 2);
  audio.play('s', 3); assert.equal(contexts.length, 3);
  audio.destroy(); audio.setEnabled(true); audio.play('a', 4); audio.destroy();
  assert.equal(contexts.length, 3); assert.ok(contexts.every(c => c.stops === 1 && c.deaths === 1));
});
test('each closed phrase is one effect; dispose happens before replacement and stale errors do nothing', () => {
  const { audio, contexts, failures, events } = harness(); audio.setEnabled(true);
  SNACK_PHRASE_KEYS.forEach((phrase, run) => {
    audio.play(phrase, run); assert.equal(contexts.length, run + 1);
    assert.equal(contexts[run].src, `/assets/snack-audio/${phrase}.wav`);
    contexts.slice(0, run).forEach(c => c.fire());
    assert.equal(contexts[run].stops, 0); assert.deepEqual(failures, []);
  });
  assert.deepEqual(events.slice(0, 4), ['play0', 'stop0', 'destroy0', 'play1']);
  contexts.at(-1)!.fire(); contexts.at(-1)!.fire(); assert.deepEqual(failures, [13]);
  audio.play('a', 13); assert.equal(contexts.length, 14);
  audio.play('a', 14); assert.equal(contexts.length, 15);
  assert.deepEqual(Object.keys(audio).sort(), ['destroy', 'play', 'setEnabled', 'stop']);
});
for (const fault of ['create', 'set:autoplay', 'set:obeyMuteSwitch', 'set:loop', 'set:volume', 'set:src', 'register', 'sync-error', 'sync-error-throw', 'play']) {
  test(`native ${fault} failure reports once, cleans up and only a fresh run retries`, () => {
    const { audio, contexts, failures, setFault } = harness(fault); audio.setEnabled(true);
    assert.doesNotThrow(() => audio.play('asa', 1)); assert.deepEqual(failures, [1]);
    contexts.forEach(c => { c.fire(); assert.equal(c.stops, 1); assert.equal(c.deaths, 1); });
    const count = contexts.length; audio.play('s', 1); assert.equal(contexts.length, count);
    setFault(); audio.play('s', 2); assert.equal(contexts.length, count + 1); assert.equal(contexts.at(-1)!.plays, 1);
  });
}
for (const fault of ['stop', 'destroy']) {
  test(`${fault} cleanup errors are contained and replacement fails honestly without creating another effect`, () => {
    const { audio, contexts, failures, setFault } = harness(fault); audio.setEnabled(true); audio.play('a', 1);
    assert.doesNotThrow(() => audio.play('s', 2));
    assert.equal(contexts.length, 1); assert.deepEqual(failures, [2]);
    assert.equal(contexts[0].stops, 1); assert.equal(contexts[0].deaths, 1);
    contexts[0].fire(); assert.deepEqual(failures, [2]);
    setFault(); audio.play('s', 3); assert.equal(contexts.length, 2);
    setFault(fault); assert.doesNotThrow(() => audio.stop()); contexts[1].fire(); assert.deepEqual(failures, [2]);
    audio.play('a', 4); assert.doesNotThrow(() => audio.destroy());
    assert.ok(contexts.every(c => c.deaths === 1));
  });
}
for (const point of ['create', 'set:autoplay', 'set:obeyMuteSwitch', 'set:loop', 'set:volume', 'set:src', 'register', 'play', 'stop', 'destroy']) {
  test(`synchronous reentry from ${point} cannot resume an obsolete setup or stop the new effect`, () => {
    const h = harness(); h.audio.setEnabled(true);
    let fired = false;
    h.setHook(at => { if (at === point && !fired) { fired = true; h.audio.play('sss', 3); } });
    h.audio.play('a', 1);
    if (point === 'stop' || point === 'destroy') h.audio.play('s', 2);
    assert.equal(fired, true);
    const fresh = h.contexts.find(c => c.src === '/assets/snack-audio/sss.wav')!;
    assert.ok(fresh); assert.equal(fresh.plays, 1); assert.equal(fresh.stops, 0); assert.equal(fresh.deaths, 0);
    h.contexts.filter(c => c !== fresh).forEach(c => c.fire());
    assert.equal(fresh.stops, 0); assert.deepEqual(h.failures, []);
    if (point.startsWith('set:')) {
      const old = h.contexts[0];
      assert.equal(old.assignments.at(-1), point.slice(4)); assert.equal(old.plays, 0);
    }
  });
}
for (const point of ['create', 'set:autoplay', 'set:obeyMuteSwitch', 'set:loop', 'set:volume', 'set:src', 'register']) {
  test(`synchronous mute/destroy from ${point} prevents play and cannot be revived by the old run`, () => {
    for (const action of ['mute', 'destroy']) {
      const h = harness(); h.audio.setEnabled(true); let fired = false;
      h.setHook(at => { if (at === point && !fired) { fired = true; if (action === 'mute') h.audio.setEnabled(false); else h.audio.destroy(); } });
      h.audio.play('a', 1); h.audio.setEnabled(true); h.audio.play('s', 1);
      assert.ok(h.contexts.every(c => c.plays === 0 && c.deaths === 1)); assert.deepEqual(h.failures, []);
    }
  });
}
test('failure cleanup synchronous reentry suppresses obsolete failure notification; reporting throws safely', () => {
  const h = harness(); h.audio.setEnabled(true); h.audio.play('a', 1);
  let fired = false;
  h.setHook(point => { if (point === 'stop' && !fired) { fired = true; h.audio.play('s', 2); } });
  h.contexts[0].fire(); assert.deepEqual(h.failures, []); assert.equal(h.contexts[1].plays, 1); assert.equal(h.contexts[1].stops, 0);
  h.setHook(); h.setFault('report'); assert.doesNotThrow(() => h.contexts[1].fire()); assert.deepEqual(h.failures, [2]);
});
test('pure deterministic synthesis matches all actual PCM bytes, hashes, motifs, exact durations and draft rights', async () => {
  const root = new URL('../miniprogram/src/assets/snack-audio/', import.meta.url);
  const before = await readFile(new URL('rights.json', root), 'utf8');
  const rights = JSON.parse(before);
  assert.equal(Object.isFrozen(SNACK_PHRASE_KEYS), true);
  assert.deepEqual(PHRASE_KEYS, SNACK_PHRASE_KEYS);
  assert.deepEqual((await readdir(root)).sort(), [...SNACK_PHRASE_KEYS.map(key => `${key}.wav`), 'rights.json'].sort());
  assert.deepEqual(createSnackAudioRights(), rights);
  assert.equal(rights.authorship.aiAssisted, true); assert.equal(rights.authorship.realHumanVoicesUsed, false); assert.equal(rights.authorship.thirdPartyRecordingsUsed, false);
  assert.equal(rights.status, 'draft'); assert.equal(rights.humanRightsReview.status, 'pending'); assert.equal(rights.humanRightsReview.reviewer, null);
  assert.equal(rights.validation.listeningReview, 'pending'); assert.equal(rights.validation.nativePlayback, 'pending');
  let total = 0;
  for (const { key, name, data } of createSnackAudioAssets() as { key: SnackPhraseKey; name: string; data: Buffer }[]) {
    const actual = await readFile(new URL(name, root));
    assert.deepEqual(actual, data); assert.deepEqual(synthesizePhrase(key), data);
    const info = rights.files.find((file: { name: string }) => file.name === name);
    assert.equal(createHash('sha256').update(data).digest('hex'), info.sha256);
    assert.equal(data.toString('ascii', 0, 4), 'RIFF'); assert.equal(data.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.equal(data.readUInt32LE(4), data.length - 8); assert.equal(data.readUInt32LE(16), 16);
    assert.equal(data.readUInt16LE(20), 1); assert.equal(data.readUInt16LE(22), 1);
    assert.equal(data.readUInt32LE(24), 8000); assert.equal(data.readUInt32LE(28), 16000);
    assert.equal(data.readUInt16LE(32), 2); assert.equal(data.readUInt16LE(34), 16);
    assert.equal(data.toString('ascii', 36, 40), 'data'); assert.equal(data.readUInt32LE(40), data.length - 44);
    assert.equal(data.length, 44 + key.length * 5120); assert.equal(info.bytes, data.length); assert.equal(info.durationSeconds, key.length * 0.32);
    for (let beat = 0; beat < key.length; beat++) assert.deepEqual(data.subarray(44 + beat * 5120, 44 + (beat + 1) * 5120), synthesizeBeat(key[beat]));
    let peak = 0; let energy = 0;
    for (let offset = 44; offset < data.length; offset += 2) { const sample = data.readInt16LE(offset); peak = Math.max(peak, Math.abs(sample)); energy += sample ** 2; }
    assert.ok(peak > 1000 && peak <= Math.ceil(32767 * 0.42)); assert.ok(energy > 0);
    assert.equal(data.readInt16LE(44), 0); assert.equal(data.readInt16LE(data.length - 2), 0);
    total += data.length;
  }
  assert.equal(total, 174696); assert.equal(total, rights.validation.totalAudioBytes); assert.ok(total <= 192 * 1024);
  assert.notDeepEqual(synthesizeBeat('a'), synthesizeBeat('s'));
  assert.throws(() => synthesizePhrase('aaaa')); assert.throws(() => synthesizeBeat('x'));
  // Import and all pure synthesis/rights functions leave source assets untouched.
  assert.equal(await readFile(new URL('rights.json', root), 'utf8'), before);
  assert.deepEqual(await Promise.all(assetNames.map(async name => (await stat(new URL(name, assetRoot), { bigint: true })).mtimeNs)), importMtimes);
});
