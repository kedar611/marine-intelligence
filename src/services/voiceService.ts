import { AgentDecisionResult, LanguageCode } from '../types/marine';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from './languageService';

const DEMO_LABEL: Record<LanguageCode, string> = {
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

export class VoiceSynthesisService {
  private static cancelPlayback: (() => void) | null = null;

  public static speakRecommendation(
    language: LanguageCode,
    verdict: AgentDecisionResult['verdictBadge'],
    cellId: string,
    onEnd: (played: boolean) => void,
  ): void {
    this.stop();
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      onEnd(false);
      return;
    }

    const voices = synth.getVoices();
    const voiceCode = SUPPORTED_LANGUAGES.find(({ code }) => code === language)!.speechVoiceCode;
    const nativeVoice = voices.find(({ lang }) => lang.toLowerCase() === voiceCode.toLowerCase())
      ?? voices.find(({ lang }) => lang.toLowerCase().split('-')[0] === language);
    const spokenLanguage = voices.length && !nativeVoice ? 'en' : language;
    const t = TRANSLATIONS[spokenLanguage];
    const key = verdict === 'SAFE_TO_GO' ? 'status_suitable'
      : verdict === 'MODERATE_CAUTION' ? 'status_moderate' : 'status_unsafe';
    const utterance = new SpeechSynthesisUtterance(`${DEMO_LABEL[spokenLanguage]}. ${cellId}. ${t[key]}.`);
    const voice = nativeVoice ?? voices.find(({ lang }) => lang.toLowerCase().split('-')[0] === 'en');
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? (spokenLanguage === 'en' ? 'en-IN' : voiceCode);
    utterance.rate = 0.9;

    const cleanUp = () => {
      clearTimeout(timeout);
      utterance.onend = null;
      utterance.onerror = null;
      this.cancelPlayback = null;
    };
    const finish = (played: boolean) => {
      cleanUp();
      onEnd(played);
    };
    const timeout = window.setTimeout(() => {
      finish(false);
      synth.cancel();
    }, 20000);
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);
    this.cancelPlayback = () => {
      cleanUp();
      synth.cancel();
    };

    try {
      synth.speak(utterance);
    } catch {
      finish(false);
    }
  }

  public static stop(): void {
    this.cancelPlayback?.();
  }
}
