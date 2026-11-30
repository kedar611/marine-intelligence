import { useLocale } from '../i18n/LocaleProvider';
import { Compass, Globe, LockKeyhole, LogOut, Moon, Smartphone, Sun, WifiOff } from 'lucide-react';
import { AppRole, LanguageCode } from '../types/marine';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../services/languageService';

interface NavbarProps {
  currentRole: AppRole;
  onRoleChange: (role: AppRole) => void;
  currentLang: LanguageCode;
  onOpenLangModal: () => void;
  signedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  isDaylightMode: boolean;
  onToggleTheme: () => void;
  simulateOffline: boolean;
  onToggleOffline: () => void;
  phoneView: boolean;
  onTogglePhone: () => void;
}

export function Navbar({
  currentRole, onRoleChange, currentLang, onOpenLangModal, signedIn, onSignIn, onSignOut,
  isDaylightMode, onToggleTheme, simulateOffline, onToggleOffline, phoneView, onTogglePhone,
}: NavbarProps) {
  const { tr } = useLocale();
  const t = TRANSLATIONS[currentLang];
  const language = SUPPORTED_LANGUAGES.find(({ code }) => code === currentLang);
  const roles: Array<[AppRole, string]> = [['fisherman', t.role_fisherman]];
  if (signedIn) roles.push(['authority', t.role_authority], ['researcher', t.role_researcher], ['data_fusion', t.role_data_fusion]);

  return (
    <header className="app-header z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 sm:px-6 sm:py-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-sky-700 text-white shadow-sm sm:h-9 sm:w-9">
            <Compass className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold leading-tight sm:text-base">{t.app_title}</p>
            <p className="hidden truncate text-[11px] text-slate-500 dark:text-slate-400 sm:block">{t.app_subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button type="button" onClick={onToggleOffline} aria-pressed={simulateOffline} aria-label={tr("Toggle offline preview")}
            className="touch-target inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 p-2 text-xs font-semibold aria-pressed:bg-amber-100 aria-pressed:text-amber-900 dark:border-slate-700">
            <WifiOff className="h-4 w-4 shrink-0" /><span className="hidden lg:inline">{simulateOffline ? tr("Offline preview on") : tr("Offline preview")}</span>
          </button>
          {currentRole === 'fisherman' && <button type="button" onClick={onTogglePhone} aria-pressed={phoneView}
            className="desktop-phone-preview hidden items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold aria-pressed:bg-sky-700 aria-pressed:text-white dark:border-slate-700">
            <Smartphone className="h-4 w-4" /> {phoneView ? tr("Exit phone view") : tr("Phone view")}
          </button>}
          <button type="button" onClick={onToggleTheme} aria-label={tr("Toggle theme")} className="touch-target grid place-items-center rounded-lg border border-slate-300 p-2 dark:border-slate-700">
            {isDaylightMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button type="button" onClick={onOpenLangModal} aria-label={tr("Select language")}
            className="touch-target inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-2 py-1.5 text-sm dark:border-slate-700">
            <Globe className="h-4 w-4 shrink-0" /><span className="hidden sm:inline">{language?.nativeLabel}</span>
          </button>
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 pb-2 sm:px-6 sm:pb-3">
        <nav aria-label={tr("App views")} className={signedIn ? "grid min-w-0 grid-cols-2 gap-1.5 sm:flex sm:flex-wrap" : "flex min-w-0"}>
          {roles.map(([role, label]) => (
            <button key={role} type="button" aria-current={role === currentRole ? 'page' : undefined}
              onClick={() => onRoleChange(role)}
              className="touch-target min-w-0 whitespace-normal break-words rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold aria-[current=page]:border-sky-700 aria-[current=page]:bg-sky-700 aria-[current=page]:text-white dark:border-slate-700 sm:text-sm">
              {label}
            </button>
          ))}
        </nav>
        <button type="button" onClick={signedIn ? onSignOut : onSignIn} aria-label={signedIn ? tr("Sign out") : tr("Authority login")}
          className="touch-target inline-flex max-w-[50vw] items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 sm:text-sm">
          {signedIn ? <><LogOut className="h-4 w-4 shrink-0" /><span className="hidden sm:inline">{tr("Sign out")}</span></>
            : <><LockKeyhole className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{tr("Authority login")}</span></>}
        </button>
      </div>
    </header>
  );
}
