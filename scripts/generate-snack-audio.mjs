import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const PHRASE_KEYS = Object.freeze(['a', 's', 'aa', 'as', 'sa', 'ss', 'aaa', 'aas', 'asa', 'ass', 'saa', 'sas', 'ssa', 'sss']);
export const SAMPLE_RATE = 8000;
export const BEAT_MS = 320;
const samplesPerBeat = SAMPLE_RATE * BEAT_MS / 1000;
// Original procedural motifs: apple has two rounded rising notes; strawberry three bright falling notes.
export const MOTIFS = Object.freeze({ a: Object.freeze([330, 495]), s: Object.freeze([740, 622, 554]) });
export function synthesizeBeat(food) {
  if (food !== 'a' && food !== 's') throw new TypeError('Unknown snack motif');
  const notes = MOTIFS[food];
  const pcm = Buffer.alloc(samplesPerBeat * 2);
  for (let i = 0; i < samplesPerBeat; i++) {
    const noteIndex = Math.min(notes.length - 1, Math.floor(i * notes.length / samplesPerBeat));
    const noteStart = Math.ceil(noteIndex * samplesPerBeat / notes.length);
    const noteEnd = Math.ceil((noteIndex + 1) * samplesPerBeat / notes.length);
    const local = i - noteStart;
    const length = noteEnd - noteStart;
    const envelope = Math.sin(Math.PI * local / (length - 1)) ** 2;
    const angle = 2 * Math.PI * notes[noteIndex] * local / SAMPLE_RATE;
    const tone = food === 'a' ? Math.sin(angle) : 0.76 * Math.sin(angle) + 0.24 * Math.sin(2 * angle);
    pcm.writeInt16LE(Math.round(32767 * 0.42 * envelope * tone), i * 2);
  }
  return pcm;
}
export function synthesizePhrase(key) {
  if (!PHRASE_KEYS.includes(key)) throw new TypeError('Unknown snack phrase');
  const pcm = Buffer.concat([...key].map(synthesizeBeat));
  const wav = Buffer.alloc(44 + pcm.length);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SAMPLE_RATE, 24); wav.writeUInt32LE(SAMPLE_RATE * 2, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(pcm.length, 40);
  pcm.copy(wav, 44);
  return wav;
}
export function createSnackAudioAssets() {
  return PHRASE_KEYS.map(key => ({ key, name: `${key}.wav`, data: synthesizePhrase(key) }));
}
export function createSnackAudioRights(assets = createSnackAudioAssets()) {
  return {
    title: '点心编小动作原创程序器乐动机', status: 'draft',
    authorship: { aiAssisted: true, realHumanVoicesUsed: false, thirdPartyRecordingsUsed: false,
      description: 'AI 辅助编写标准库程序确定性合成；没有人声、外部录音、歌曲或表演者模仿，不据此宣称法律权利归属。' },
    generation: { script: 'scripts/generate-snack-audio.mjs', sampleRate: SAMPLE_RATE, channels: 1, bitsPerSample: 16,
      beatMs: BEAT_MS, motifsHz: MOTIFS, amplitude: 0.42,
      envelope: '每音独立 sin(pi*t)^2；苹果正弦上行双音，草莓基音0.76与二次谐波0.24下行三音；按字母顺序逐拍连接，不去重。' },
    files: assets.map(({ name, key, data }) => ({ name, phrase: key, durationSeconds: key.length * BEAT_MS / 1000,
      bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') })),
    humanRightsReview: { status: 'pending', reviewer: null, reviewedAt: null, note: '须由不同具名真人独立检查本批素材；不沿用旧批签收。' },
    validation: { totalAudioBytes: assets.reduce((sum, item) => sum + item.data.length, 0), maxAudioBytes: 192 * 1024,
      nativePlayback: 'pending', listeningReview: 'pending', listeningReviewer: null },
  };
}
export async function writeSnackAudioAssets() {
  const root = new URL('../miniprogram/src/assets/snack-audio/', import.meta.url);
  const assets = createSnackAudioAssets();
  await mkdir(root, { recursive: true });
  for (const { name, data } of assets) await writeFile(new URL(name, root), data);
  await writeFile(new URL('rights.json', root), `${JSON.stringify(createSnackAudioRights(assets), null, 2)}\n`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await writeSnackAudioAssets();
