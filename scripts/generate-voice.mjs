// Install these build-only tools before regenerating the bundled clips:
// npm install --prefix node_modules/.sagarmitra-voice-tools --ignore-scripts espeak-ng@1.0.2 @breezystack/lamejs@1.2.7
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import espeak from '../node_modules/.sagarmitra-voice-tools/node_modules/espeak-ng/dist/espeak-ng.js';
import { Mp3Encoder, WavHeader } from '../node_modules/.sagarmitra-voice-tools/node_modules/@breezystack/lamejs/dist/lamejs.js';

const { outputFiles } = buildSync({
  entryPoints: ['src/services/languageService.ts'],
  bundle: true,
  format: 'esm',
  write: false,
});
const { TRANSLATIONS } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

const intro = {
  en: 'Demo with sample data',
  hi: 'नमूना डेटा का प्रदर्शन',
  mr: 'नमुना माहितीचे प्रात्यक्षिक',
  ta: 'மாதிரி தரவுக் காட்சி',
  te: 'నమూనా డేటా ప్రదర్శన',
  bn: 'নমুনা তথ্যের প্রদর্শন',
  gu: 'નમૂનાના ડેટાનું પ્રદર્શન',
  ml: 'മാതൃകാ ഡാറ്റയുടെ പ്രദർശനം',
  kn: 'ಮಾದರಿ ಡೇಟಾ ಪ್ರದರ್ಶನ',
  or: 'ନମୁନା ତଥ୍ୟ ପ୍ରଦର୍ଶନ',
};

const alerts = { safe: 'status_suitable', caution: 'status_moderate', danger: 'status_unsafe' };
const folder = new URL('../src/assets/voice/', import.meta.url);
mkdirSync(folder, { recursive: true });

for (const [language, sentence] of Object.entries(intro)) {
  for (const [clip, translation] of Object.entries(alerts)) {
    const verdict = TRANSLATIONS[language][translation].toLowerCase();
    const text = `${sentence}. ${verdict}.`;
    const result = await espeak({ arguments: ['-w', 'speech.wav', '-v', language, '-s', '142', '-b', '1', text] });
    const bytes = result.FS.readFile('speech.wav');
    const wav = WavHeader.readHeader(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    if (wav.channels !== 1 || !wav.dataLen) throw new Error(`Invalid speech recording for ${language}-${clip}`);
    const words = new Int16Array(bytes.buffer, bytes.byteOffset + wav.dataOffset, wav.dataLen / 2);
    const encoder = new Mp3Encoder(1, wav.sampleRate, 48);
    const encoded = [];
    for (let index = 0; index < words.length; index += 1152) {
      encoded.push(Buffer.from(encoder.encodeBuffer(words.subarray(index, index + 1152))));
    }
    encoded.push(Buffer.from(encoder.flush()));
    writeFileSync(new URL(`${language}-${clip}.mp3`, folder), Buffer.concat(encoded));
  }
}
