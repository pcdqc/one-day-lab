/** Original deterministic PCM synthesis. No network, recordings, configuration, or dependencies. */
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const directory = new URL('../miniprogram/src/assets/family-audio/', import.meta.url);
const sampleRate = 8000;
// MIDI notes composed for this activity: two playful four-note phrases, 900 ms each.
const melody = [60, 64, 67, 64, 62, 65, 69, 67];
const motifs = { clap: [76, 79], wave: [67, 72, 76], palms: [60, 67] };
const duration = { melody: 7.2, clap: 0.24, wave: 0.36, palms: 0.30 };
const hz = note => 440 * 2 ** ((note - 69) / 12);
const tone = (note, t) => Math.sin(2 * Math.PI * hz(note) * t) + 0.18 * Math.sin(4 * Math.PI * hz(note) * t);
function sample(name, t) {
  if (name === 'melody') {
    const noteIndex = Math.min(7, Math.floor(t / 0.9));
    const local = t - noteIndex * 0.9;
    // Rounded attack and release, with breathing space at every visual beat.
    const envelope = Math.min(1, local / 0.025) * Math.max(0, Math.min(1, (0.7 - local) / 0.16));
    return 0.34 * envelope * tone(melody[noteIndex], local);
  }
  const notes = motifs[name];
  const spacing = duration[name] / notes.length;
  let value = 0;
  for (let i = 0; i < notes.length; i++) {
    const local = t - i * spacing;
    if (local >= 0) {
      const envelope = Math.min(1, local / 0.008) * Math.exp(-local * 28) * Math.min(1, (duration[name] - t) / 0.025);
      value += 0.36 * envelope * tone(notes[i], local);
    }
  }
  return value;
}
function wav(name) {
  const frames = Math.round(sampleRate * duration[name]);
  const buffer = Buffer.alloc(44 + frames * 2);
  buffer.write('RIFF'); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write('WAVE', 8);
  buffer.write('fmt ', 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22); buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i++) {
    const limited = Math.max(-0.8, Math.min(0.8, sample(name, i / sampleRate)));
    buffer.writeInt16LE(Math.round(limited * 32767), 44 + i * 2);
  }
  return buffer;
}
const names = ['melody', 'clap', 'wave', 'palms'];
const files = names.map(name => ({ name: `${name}.wav`, buffer: wav(name), durationSeconds: duration[name] }));
const totalAudioBytes = files.reduce((total, file) => total + file.buffer.length, 0);
if (totalAudioBytes > 128 * 1024) throw new Error(`Audio budget exceeded: ${totalAudioBytes}`);
await mkdir(directory, { recursive: true });
for (const file of files) await writeFile(new URL(file.name, directory), file.buffer);
const rights = {
  title: '动作火车原创器乐素材',
  generation: { source: 'scripts/generate-family-audio.mjs', method: 'Node.js标准库确定性正弦波与二次谐波合成；显式MIDI音符、平滑起落包络、PCM限幅；无随机数', sampleRate, channels: 1, bitsPerSample: 16, melodyMidi: melody, beatSeconds: 0.9, motifsMidi: motifs },
  authorship: { description: 'AI辅助为本项目创作的音符编排与合成程序；未经具名真人权利审核，不宣称已完成著作权归属或法律结论。', aiAssisted: true, thirdPartyRecordingsUsed: false, thirdPartyCompositionsUsed: false, realHumanVoicesUsed: false, imitatedSongOrPerformer: false },
  humanRightsReview: { status: 'pending', reviewer: null, signedAt: null },
  validation: { nativePlayback: 'pending', listeningReview: 'pending', audioBudgetBytes: 128 * 1024, totalAudioBytes },
  files: files.map(({ name, buffer, durationSeconds }) => ({ name, bytes: buffer.length, sha256: createHash('sha256').update(buffer).digest('hex'), durationSeconds })),
};
await writeFile(new URL('rights.json', directory), `${JSON.stringify(rights, null, 2)}\n`);
console.log(`Generated exactly ${files.length} WAV files, ${totalAudioBytes}/131072 audio bytes at ${fileURLToPath(directory)}`);
