import { AgentDecisionResult, LanguageCode } from '../types/marine';

const recordings = import.meta.glob<string>('../assets/voice/*.mp3', {
  eager: true, import: 'default', query: '?url',
});

const clipNames: Record<AgentDecisionResult['verdictBadge'], string> = {
  SAFE_TO_GO: 'safe',
  MODERATE_CAUTION: 'caution',
  DANGER_DO_NOT_GO: 'danger',
};

export class AdvisoryPlayback {
  private static active: HTMLAudioElement | null = null;

  public static play(
    language: LanguageCode,
    verdict: AgentDecisionResult['verdictBadge'],
    onFinish: (played: boolean) => void,
  ): void {
    this.stop();
    const recording = recordings[`../assets/voice/${language}-${clipNames[verdict]}.mp3`];
    if (!recording) {
      onFinish(false);
      return;
    }

    const audio = new Audio(recording);
    this.active = audio;
    const finish = (played: boolean) => {
      if (this.active !== audio) return;
      this.stop();
      onFinish(played);
    };

    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.play().catch(() => finish(false));
  }

  public static stop(): void {
    const audio = this.active;
    if (!audio) return;
    this.active = null;
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
  }
}
