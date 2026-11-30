import { Anchor, Globe, LockKeyhole, LogOut, Moon, Sun, WifiOff } from 'lucide-react';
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
}

export function Navbar({
  currentRole, onRoleChange, currentLang, onOpenLangModal, signedIn, onSignIn, onSignOut,
  isDaylightMode, onToggleTheme, simulateOffline, onToggleOffline,
}: NavbarProps) {
  const t = TRANSLATIONS[currentLang];
  const language = SUPPORTED_LANGUAGES.find(({ code }) => code === currentLang);
  const roles: Array<[AppRole, string]> = [['fisherman', t.role_fisherman]];
  if (signedIn) roles.push(['authority', t.role_authority], ['researcher', t.role_researcher], ['data_fusion', t.role_data_fusion]);

  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 font-extrabold">
          <Anchor className="h-6 w-6 text-sky-700 dark:text-sky-400" />
          <span>{t.app_title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onToggleOffline} aria-pressed={simulateOffline} aria-label="Toggle offline preview"
            className="rounded-lg border border-slate-300 p-2 aria-pressed:bg-amber-100 aria-pressed:text-amber-900 dark:border-slate-700">
            <WifiOff className="h-4 w-4" />
          </button>
          <button type="button" onClick={onToggleTheme} aria-label="Toggle theme" className="rounded-lg border border-slate-300 p-2 dark:border-slate-700">
            {isDaylightMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button type="button" onClick={onOpenLangModal} aria-label="Select language"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2 py-1.5 text-sm dark:border-slate-700">
            <Globe className="h-4 w-4" /><span>{language?.nativeLabel}</span>
          </button>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 pb-3 sm:px-6">
        <nav aria-label="App views" className="flex flex-wrap gap-1.5">
          {roles.map(([role, label]) => (
            <button key={role} type="button" aria-current={role === currentRole ? 'page' : undefined}
              onClick={() => onRoleChange(role)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold aria-[current=page]:border-sky-700 aria-[current=page]:bg-sky-700 aria-[current=page]:text-white dark:border-slate-700 sm:text-sm">
              {label}
            </button>
          ))}
        </nav>
        <button type="button" onClick={signedIn ? onSignOut : onSignIn}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 sm:text-sm">
          {signedIn ? <><LogOut className="h-4 w-4" /> Sign out</> : <><LockKeyhole className="h-4 w-4" /> Authority login</>}
        </button>
      </div>
    </header>
  );
}
