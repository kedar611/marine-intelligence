import { lazy, Suspense, useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AppRole, LanguageCode } from './types/marine';
import { readLocal, writeLocal } from './services/localStorage';
import { SUPPORTED_LANGUAGES } from './services/languageService';
import { useAuthoritySession } from './services/useAuthoritySession';
import { Navbar } from './components/Navbar';
import { AuthorityLogin } from './components/AuthorityLogin';
import { LanguageModal } from './components/LanguageModal';
import { LiveConditions } from './components/LiveConditions';
import { StormBulletins } from './components/StormBulletins';

const AuthorityWorkspace = lazy(() => import('./components/AuthorityWorkspace'));

export default function App() {
  const [selectedRole, setSelectedRole] = useState<AppRole>('fisherman');
  const [language, setLanguage] = useState<LanguageCode>(() => readLocal('language', 'mr',
    (value): value is LanguageCode => SUPPORTED_LANGUAGES.some(({ code }) => code === value)));
  const [daylight, setDaylight] = useState(() => readLocal('daylight', true,
    (value): value is boolean => typeof value === 'boolean'));
  const [connected, setConnected] = useState(() => navigator.onLine);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showLanguage, setShowLanguage] = useState(false);
  const [error, setError] = useState('');
  const { session, signedIn, signIn, signOut, check } = useAuthoritySession();
  const role = signedIn ? selectedRole : 'fisherman';
  const isOffline = !connected || simulateOffline;

  useEffect(() => {
    const update = () => setConnected(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    writeLocal('language', language);
  }, [language]);
  useEffect(() => { writeLocal('daylight', daylight); }, [daylight]);

  async function logout() {
    setError('');
    try {
      await signOut();
      setSelectedRole('fisherman');
    } catch {
      setError('Could not sign out. Reconnect and try again.');
    }
  }

  return (
    <div className={daylight ? 'theme-light' : 'theme-dark dark'}>
      <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <Navbar currentRole={role} onRoleChange={setSelectedRole} currentLang={language}
          onOpenLangModal={() => setShowLanguage(true)} signedIn={signedIn} onSignIn={() => setShowLogin(true)}
          onSignOut={() => void logout()} isDaylightMode={daylight} onToggleTheme={() => setDaylight((value) => !value)}
          simulateOffline={simulateOffline} onToggleOffline={() => setSimulateOffline((value) => !value)} />
        {isOffline && (
          <div role="status" className="flex flex-wrap items-center gap-2 border-b border-amber-300 bg-amber-100 px-4 py-2 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
            <WifiOff className="h-4 w-4" />
            <span>{simulateOffline ? 'Offline preview.' : 'Offline.'} Connect to refresh forecasts and bulletins.</span>
            {simulateOffline && <button type="button" className="ml-auto font-bold underline" onClick={() => setSimulateOffline(false)}>End preview</button>}
          </div>
        )}
        {error && <p role="alert" className="bg-amber-100 px-4 py-2 text-sm text-amber-900">{error}</p>}
        <main className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
          {(role === 'fisherman' || role === 'authority') && <StormBulletins isOffline={isOffline} />}
          {role === 'fisherman'
            ? <LiveConditions isOffline={isOffline} />
            : <Suspense fallback={<p role="status">Loading authority workspace…</p>}>
                <AuthorityWorkspace role={role} language={language} isOffline={isOffline} onSessionExpired={() => void check()} />
              </Suspense>}
        </main>
        <LanguageModal isOpen={showLanguage} onClose={() => setShowLanguage(false)} currentLang={language}
          onSelectLang={(value) => { setLanguage(value); setShowLanguage(false); }} />
        {showLogin && !signedIn && (
          <AuthorityLogin configured={session?.configured ?? null} isOffline={isOffline} onClose={() => setShowLogin(false)}
            onSignIn={async (id, password) => {
              await signIn(id, password);
              setSelectedRole('authority');
              setShowLogin(false);
            }} />
        )}
      </div>
    </div>
  );
}
