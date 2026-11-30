import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

// Provide the unpacked npm packages espeak-ng@1.0.2 and lamejs@1.2.1.
const [espeakDir, lameDir] = process.argv.slice(2);
assert(espeakDir && lameDir, 'Pass paths to the unpacked espeak-ng and lamejs packages.');
const { default: espeak } = await import(pathToFileURL(resolve(espeakDir, 'dist/espeak-ng.js')).href);
const wasmBinary = await readFile(resolve(espeakDir, 'dist/espeak-ng.wasm'));
const { lamejs } = runInNewContext(await readFile(resolve(lameDir, 'lame.min.js'), 'utf8') + '\n({ lamejs })');
const phrases = JSON.parse(await readFile(new URL('./voice-phrases.json', import.meta.url), 'utf8'));
const output = new URL('../src/assets/voices/', import.meta.url);
const sampleRate = 22050;
const padding = Math.round(sampleRate * 0.085);
const manifest = {};
await mkdir(output, { recursive: true });

for (const [language, words] of Object.entries(phrases)) {
  const tokens = { ...Object.fromEntries(Array.from({ length: 100 }, (_, n) => [n, String(n)])), ...words };
  const pcm = [];
  const clips = {};
  let position = 0;
  for (const [name, text] of Object.entries(tokens)) {
    const speech = await espeak({
      wasmBinary,
      arguments: ['-v', language === 'en' ? 'en-in' : language, '-s', '145', '-b', '1', '-w', '/voice.wav', text],
      printErr: (line) => { if (!line.startsWith('program exited')) console.error(line); },
    });
    const wav = Buffer.from(speech.FS.readFile('/voice.wav'));
    assert(wav.readUInt32LE(24) === sampleRate && wav.toString('ascii', 36, 40) === 'data', 'Expected 22.05 kHz PCM');
    const samples = new Int16Array(wav.buffer, wav.byteOffset + 44, wav.readUInt32LE(40) / 2);
    const first = samples.findIndex((value) => Math.abs(value) > 96);
    const last = samples.findLastIndex((value) => Math.abs(value) > 96);
    assert(first >= 0 && last > first, `Missing speech for ${language} ${name}`);
    const syllable = samples.slice(Math.max(0, first - 512), last + 513);
    const clip = new Int16Array(padding + syllable.length + padding);
    clip.set(syllable, padding);
    pcm.push(clip);
    clips[name] = [Number((position / sampleRate).toFixed(5)), Number((clip.length / sampleRate).toFixed(5))];
    position += clip.length;
  }
  const audio = new Int16Array(position);
  let offset = 0;
  for (const clip of pcm) {
    audio.set(clip, offset);
    offset += clip.length;
  }
  const encoder = new lamejs.Mp3Encoder(1, sampleRate, 32);
  const chunks = [];
  for (let i = 0; i < audio.length; i += 1152) chunks.push(Buffer.from(encoder.encodeBuffer(audio.subarray(i, i + 1152))));
  chunks.push(Buffer.from(encoder.flush()));
  await writeFile(new URL(`${language}.mp3`, output), Buffer.concat(chunks));
  manifest[language] = clips;
  console.log(`${language}: rendered ${Object.keys(clips).length} clips`);
}
await writeFile(new URL('segments.json', output), JSON.stringify(manifest, null, 0) + '\n');
