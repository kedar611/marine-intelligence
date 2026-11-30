import { AgentDecisionResult, LanguageCode } from '../types/marine';
import { TRANSLATIONS } from './languageService';
import type { LiveForecast } from './liveForecast';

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

const LIVE_WORDS: Record<LanguageCode, [string, string, string, string, string, string]> = {
  en: ['Marine forecast from Open-Meteo.', 'Wind', 'kilometres per hour', 'Wave height', 'metres', 'Check official marine warnings before sailing.'],
  hi: ['ओपन मेटियो का समुद्री पूर्वानुमान।', 'हवा', 'किलोमीटर प्रति घंटा', 'लहरों की ऊँचाई', 'मीटर', 'समुद्र में जाने से पहले आधिकारिक चेतावनी देखें।'],
  mr: ['ओपन मेटिओचा सागरी हवामान अंदाज.', 'वारा', 'किलोमीटर प्रति तास', 'लाटांची उंची', 'मीटर', 'समुद्रात जाण्यापूर्वी अधिकृत इशारे तपासा.'],
  ta: ['ஓபன் மெட்டியோவின் கடல் வானிலை முன்னறிவிப்பு.', 'காற்றின் வேகம்', 'கிலோமீட்டர் மணிக்கு', 'அலை உயரம்', 'மீட்டர்', 'கடலுக்குச் செல்லும் முன் அதிகாரப்பூர்வ எச்சரிக்கையைப் பார்க்கவும்.'],
  te: ['ఓపెన్ మెటియో సముద్ర వాతావరణ అంచనా.', 'గాలి వేగం', 'గంటకు కిలోమీటర్లు', 'అలల ఎత్తు', 'మీటర్లు', 'సముద్రానికి వెళ్లే ముందు అధికారిక హెచ్చరికలను చూడండి.'],
  bn: ['ওপেন মেটিওর সমুদ্রের আবহাওয়ার পূর্বাভাস।', 'বাতাসের গতি', 'কিলোমিটার প্রতি ঘণ্টায়', 'ঢেউয়ের উচ্চতা', 'মিটার', 'সমুদ্রে যাওয়ার আগে সরকারি সতর্কতা দেখুন।'],
  gu: ['ઓપન મેટિઓની દરિયાઈ હવામાન આગાહી.', 'પવનની ગતિ', 'કિલોમીટર પ્રતિ કલાક', 'મોજાંની ઊંચાઈ', 'મીટર', 'દરિયે જતાં પહેલાં સત્તાવાર ચેતવણી તપાસો.'],
  ml: ['ഓപ്പൺ മീറ്റിയോയുടെ സമുദ്ര കാലാവസ്ഥാ പ്രവചനം.', 'കാറ്റിന്റെ വേഗം', 'കിലോമീറ്റർ മണിക്കൂറിൽ', 'തിരമാലയുടെ ഉയരം', 'മീറ്റർ', 'കടലിൽ പോകുന്നതിന് മുമ്പ് ഔദ്യോഗിക മുന്നറിയിപ്പുകൾ പരിശോധിക്കുക.'],
  kn: ['ಓಪನ್ ಮೆಟಿಯೋದ ಸಮುದ್ರ ಹವಾಮಾನ ಮುನ್ಸೂಚನೆ.', 'ಗಾಳಿಯ ವೇಗ', 'ಕಿಲೋಮೀಟರ್ ಪ್ರತಿ ಗಂಟೆಗೆ', 'ಅಲೆಗಳ ಎತ್ತರ', 'ಮೀಟರ್', 'ಸಮುದ್ರಕ್ಕೆ ಹೋಗುವ ಮೊದಲು ಅಧಿಕೃತ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.'],
  or: ['ଓପନ ମେଟିଓର ସାମୁଦ୍ରିକ ପାଣିପାଗ ପୂର୍ବାନୁମାନ।', 'ପବନର ବେଗ', 'କିଲୋମିଟର ପ୍ରତି ଘଣ୍ଟା', 'ତରଙ୍ଗର ଉଚ୍ଚତା', 'ମିଟର', 'ସମୁଦ୍ରକୁ ଯିବା ପୂର୍ବରୁ ସରକାରୀ ଚେତାବନୀ ଦେଖନ୍ତୁ।'],
};

export class AdvisoryPlayback {
  private static cancel: (() => void) | null = null;

  public static play(language: LanguageCode, verdict: AgentDecisionResult['verdictBadge'], onFinish: (played: boolean) => void) {
    const key = verdict === 'SAFE_TO_GO' ? 'status_suitable'
      : verdict === 'MODERATE_CAUTION' ? 'status_moderate' : 'status_unsafe';
    this.speak(language, `${SAMPLE[language]} ${TRANSLATIONS[language][key].toLocaleLowerCase()}.`, onFinish);
  }

  public static playForecast(language: LanguageCode, forecast: LiveForecast, onFinish: (played: boolean) => void) {
    const [intro, windLabel, windUnit, waveLabel, waveUnit, caution] = LIVE_WORDS[language];
    const format = new Intl.NumberFormat(`${language}-IN`, { maximumFractionDigits: 2 });
    const wind = forecast.weather?.windSpeed;
    const wave = forecast.marine?.waveHeight;
    const text = [
      intro,
      wind == null ? '' : `${windLabel}: ${format.format(wind)} ${windUnit}.`,
      wave == null ? '' : `${waveLabel}: ${format.format(wave)} ${waveUnit}.`,
      caution,
    ].filter(Boolean).join(' ');
    this.speak(language, text, onFinish);
  }

  private static speak(language: LanguageCode, text: string, onFinish: (played: boolean) => void) {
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

    const utterance = new SpeechSynthesisUtterance(text);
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
