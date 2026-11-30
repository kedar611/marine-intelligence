import { lazy, Suspense, useEffect, useState } from 'react';
import { Activity, Map as MapIcon, WifiOff } from 'lucide-react';
import { AppRole } from './types/marine';
import { readLocal, writeLocal } from './services/localStorage';
import { useLocale } from './i18n/LocaleProvider';
import { useAuthoritySession } from './services/useAuthoritySession';
import { Navbar } from './components/Navbar';
import { AuthorityLogin } from './components/AuthorityLogin';
import { LanguageModal } from './components/LanguageModal';
import { LiveConditions } from './components/LiveConditions';
import { StormBulletins, useStormBulletins } from './components/StormBulletins';
import { MobileDeviceFrame } from './components/MobileDeviceFrame';

const AuthorityWorkspace = lazy(() => import('./components/AuthorityWorkspace'));
const FishermanDemo = lazy(() => import('./components/FishermanDemo'));

export default function App() {
  const [selectedRole, setSelectedRole] = useState<AppRole>('fisherman');
  const { language, changeLanguage, tr } = useLocale();
  const [daylight, setDaylight] = useState(() => readLocal('daylight', true,
    (value): value is boolean => typeof value === 'boolean'));
  const [connected, setConnected] = useState(() => navigator.onLine);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showLanguage, setShowLanguage] = useState(false);
  const [fishermanView, setFishermanView] = useState<'live' | 'simulator' | 'grid'>('live');
  const [phoneView, setPhoneView] = useState(false);
  const [error, setError] = useState('');
  const { session, signedIn, signIn, signOut, check } = useAuthoritySession();
  const role = signedIn ? selectedRole : 'fisherman';
  const showSimulator = fishermanView !== 'live';
  const isOffline = !connected || simulateOffline;
  const stormFeed = useStormBulletins(isOffline);

  useEffect(() => {
    const update = () => setConnected(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => { writeLocal('daylight', daylight); }, [daylight]);

  async function logout() {
    setError('');
    try {
      await signOut();
      setSelectedRole('fisherman');
    } catch {
      setError(tr("Could not sign out. Reconnect and try again."));
    }
  }

  const content = role === 'fisherman' ? (
    <div className="space-y-4">
      <nav aria-label={tr("Fisherman dashboard mode")} className="grid w-full grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex sm:w-fit">
        <button type="button" onClick={() => setFishermanView('live')} aria-pressed={!showSimulator}
          className="touch-target inline-flex min-w-0 items-center justify-center gap-1.5 break-words rounded-lg px-2 py-2 text-xs font-bold aria-pressed:bg-sky-700 aria-pressed:text-white sm:gap-2 sm:px-3 sm:text-sm">
          <Activity className="h-4 w-4 shrink-0" /> <span className="min-w-0">{tr("Live conditions")}</span></button>
        <button type="button" onClick={() => setFishermanView('simulator')} aria-pressed={showSimulator}
          className="touch-target inline-flex min-w-0 items-center justify-center gap-1.5 break-words rounded-lg px-2 py-2 text-xs font-bold aria-pressed:bg-sky-700 aria-pressed:text-white sm:gap-2 sm:px-3 sm:text-sm">
          <MapIcon className="h-4 w-4 shrink-0" /> <span className="min-w-0">{tr("Mumbai simulator")}</span></button>
      </nav>
      {showSimulator
        ? <Suspense fallback={<p role="status">{tr("Loading Mumbai simulator…")}</p>}>
            <FishermanDemo language={language} isOffline={isOffline} compact={phoneView} focusMap={fishermanView === 'grid'} />
          </Suspense>
        : <LiveConditions isOffline={isOffline} language={language} stormFeed={stormFeed} compact={phoneView}
            onOpenGridMap={() => setFishermanView('grid')} />}
    </div>
  ) : (
    <div className="space-y-4">
      {role === 'authority' && <StormBulletins feed={stormFeed} compact />}
      <Suspense fallback={<p role="status">{tr("Loading authority workspace…")}</p>}>
        <AuthorityWorkspace role={role} language={language} isOffline={isOffline} onSessionExpired={() => void check()} />
      </Suspense>
    </div>
  );

  return (
    <div className={daylight ? 'theme-light' : 'theme-dark dark'}>
      <div className="app-shell min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <Navbar currentRole={role} onRoleChange={setSelectedRole} currentLang={language}
          onOpenLangModal={() => setShowLanguage(true)} signedIn={signedIn} onSignIn={() => setShowLogin(true)}
          onSignOut={() => void logout()} isDaylightMode={daylight} onToggleTheme={() => setDaylight((value) => !value)}
          simulateOffline={simulateOffline} onToggleOffline={() => setSimulateOffline((value) => !value)}
          phoneView={phoneView} onTogglePhone={() => setPhoneView((value) => !value)} />
        {isOffline && (
          <div role="status" className="flex flex-wrap items-center gap-2 border-b border-amber-300 bg-amber-100 px-4 py-2 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
            <WifiOff className="h-4 w-4" />
            <span>{simulateOffline ? tr("Offline preview.") : tr("Offline.")} {tr("Connect to refresh forecasts and bulletins.")}</span>
            {simulateOffline && <button type="button" className="ml-auto font-bold underline" onClick={() => setSimulateOffline(false)}>{tr("End preview")}</button>}
          </div>
        )}
        {error && <p role="alert" className="bg-amber-100 px-4 py-2 text-sm text-amber-900">{error}</p>}
        <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-5">
          {role === 'fisherman' && phoneView
            ? <MobileDeviceFrame isOffline={isOffline} onExitMobileView={() => setPhoneView(false)}>{content}</MobileDeviceFrame>
            : content}
        </main>
        <LanguageModal isOpen={showLanguage} onClose={() => setShowLanguage(false)} currentLang={language}
          onSelectLang={changeLanguage} />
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
