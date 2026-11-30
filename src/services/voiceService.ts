import { AgentDecisionResult, LanguageCode } from '../types/marine';
import { TRANSLATIONS } from './languageService';

const SAMPLE = {
  en: 'Practice scenario. Sample data.',
  hi: 'अभ्यास परिदृश्य। नमूना डेटा।',
  mr: 'सरावासाठी नमुना माहिती.',
  ta: 'பயிற்சிக்கான மாதிரி தரவு.',
  te: 'అభ్యాసం కోసం నమూనా డేటా.',
  bn: 'অনুশীলনের জন্য নমুনা তথ্য।',
  gu: 'અભ્યાસ માટે નમૂનાની માહિતી.',
  ml: 'പരിശീലനത്തിനുള്ള മാതൃകാ ഡാറ്റ.',
  kn: 'ಅಭ್ಯಾಸಕ್ಕಾಗಿ ಮಾದರಿ ಮಾಹಿತಿ.',
  or: 'ଅଭ୍ୟାସ ପାଇଁ ନମୁନା ତଥ୍ୟ।',
} satisfies Record<LanguageCode, string>;

export class AdvisoryPlayback {
  private static cancel: (() => void) | null = null;

  public static play(language: LanguageCode, verdict: AgentDecisionResult['verdictBadge'], onFinish: (played: boolean) => void) {
    this.stop();
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      onFinish(false);
      return;
    }
    const locale = `${language}-IN`;
    const voices = synth.getVoices();
    const voice = voices.find(({ lang }) => lang.toLowerCase() === locale.toLowerCase())
      ?? voices.find(({ lang }) => lang.toLowerCase().split(/[-_]/)[0] === language);
    if (voices.length && !voice) {
      onFinish(false);
      return;
    }

    const key = verdict === 'SAFE_TO_GO' ? 'status_suitable'
      : verdict === 'MODERATE_CAUTION' ? 'status_moderate' : 'status_unsafe';
    const sentence = TRANSLATIONS[language][key].toLocaleLowerCase(locale);
    const utterance = new SpeechSynthesisUtterance(`${SAMPLE[language]} ${sentence}.`);
    utterance.lang = voice?.lang ?? locale;
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9;

    const cleanup = () => {
      window.clearTimeout(timeout);
      utterance.onend = null;
      utterance.onerror = null;
      this.cancel = null;
    };
    const timeout = window.setTimeout(() => { cleanup(); synth.cancel(); onFinish(false); }, 20000);
    utterance.onend = () => { cleanup(); onFinish(true); };
    utterance.onerror = () => { cleanup(); onFinish(false); };
    this.cancel = () => { cleanup(); synth.cancel(); };
    try { synth.speak(utterance); } catch { cleanup(); onFinish(false); }
  }

  public static stop() {
    this.cancel?.();
  }
}
