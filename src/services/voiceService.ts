import type { AgentDecisionResult, LanguageCode } from '../types/marine';
import type { LiveForecast } from './liveForecast';
import segments from '../assets/voices/segments.json';

const audioFiles = import.meta.glob<string>('../assets/voices/*.mp3', { eager: true, query: '?url', import: 'default' });
const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false });
const clipIndex: Record<LanguageCode, Record<string, number[]>> = segments;

export const AUDIO_ERROR = "Audio could not play. Tap to try again.";

function numberClips(value: number): string[] {
  const [whole, fraction] = numberFormat.format(Math.abs(value)).split('.');
  const integer = whole.length <= 2 ? [whole] : [...whole];
  return [...(value < 0 ? ['minus'] : []), ...integer, ...(fraction ? ['point', ...fraction] : [])];
}

export class AdvisoryPlayback {
  private static context: AudioContext | null = null;
  private static lastAudio: { language: LanguageCode; buffer: AudioBuffer } | null = null;
  private static cancel: (() => void) | null = null;

  public static play(language: LanguageCode, verdict: AgentDecisionResult['verdictBadge'], onFinish: (played: boolean) => void) {
    const clip = verdict === 'SAFE_TO_GO' ? 'safe' : verdict === 'MODERATE_CAUTION' ? 'moderate' : 'unsafe';
    this.playClips(language, [clip], onFinish);
  }

  public static playForecast(language: LanguageCode, forecast: LiveForecast, onFinish: (played: boolean) => void) {
    const clips = ['intro'];
    const wind = forecast.weather?.windSpeed;
    const waves = forecast.marine?.waveHeight;
    if (wind != null) clips.push('wind', ...numberClips(wind), 'windUnit');
    if (waves != null) clips.push('waves', ...numberClips(waves), 'wavesUnit');
    clips.push('caution');
    this.playClips(language, clips, onFinish);
  }

  private static async loadAudio(context: AudioContext, language: LanguageCode, signal: AbortSignal) {
    if (this.lastAudio?.language === language) return this.lastAudio.buffer;
    const response = await fetch(audioFiles['../assets/voices/' + language + '.mp3'], { signal });
    if (!response.ok) throw new Error('Speech audio is unavailable');
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    if (!signal.aborted) this.lastAudio = { language, buffer };
    return buffer;
  }

  private static playClips(language: LanguageCode, clips: string[], onFinish: (played: boolean) => void) {
    this.stop();
    const controller = new AbortController();
    const sources: AudioBufferSourceNode[] = [];
    const finish = (played: boolean) => {
      if (controller.signal.aborted) return;
      this.stop();
      onFinish(played);
    };
    const timeout = window.setTimeout(() => finish(false), 15000);
    this.cancel = () => {
      window.clearTimeout(timeout);
      controller.abort();
      for (const source of sources) {
        source.onended = null;
        source.stop();
        source.disconnect();
      }
    };

    try {
      const Engine = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Engine) { finish(false); return; }
      const context = this.context ??= new Engine();
      // Start resuming within the tap, before downloading or decoding the audio.
      const ready = context.resume();
      void Promise.all([ready, this.loadAudio(context, language, controller.signal)]).then(([, buffer]) => {
        if (controller.signal.aborted) return;
        window.clearTimeout(timeout);
        let time = context.currentTime + 0.04;
        clips.forEach((clip) => {
          const [offset, duration] = clipIndex[language][clip];
          const source = context.createBufferSource();
          source.buffer = buffer;
          source.connect(context.destination);
          source.start(time, offset, duration);
          sources.push(source);
          time += duration;
        });
        sources[sources.length - 1].onended = () => finish(true);
      }).catch(() => finish(false));
    } catch {
      finish(false);
    }
  }

  public static stop() {
    const cancel = this.cancel;
    this.cancel = null;
    cancel?.();
  }
}
