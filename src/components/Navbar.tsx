import React from 'react';
import {
  Anchor,
  ShieldAlert,
  Compass,
  Database,
  Globe,
  Wifi,
  WifiOff,
  Sun,
  Moon,
  BarChart3,
  Smartphone,
  Monitor,
  Award
} from 'lucide-react';
import { AppRole, LanguageCode, SystemScenario } from '../types/marine';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../services/languageService';

interface NavbarProps {
  currentRole: AppRole;
  onRoleChange: (role: AppRole) => void;
  currentLang: LanguageCode;
  onOpenLangModal: () => void;
  scenario: SystemScenario;
  showScenarios: boolean;
  onScenarioChange: (scenario: SystemScenario) => void;
  isOffline: boolean;
  simulateOffline: boolean;
  onToggleOffline: () => void;
  isDaylightMode: boolean;
  onToggleTheme: () => void;
  isDeviceFrameView: boolean;
  onToggleDeviceFrame: () => void;
  onOpenPitchModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRole,
  onRoleChange,
  currentLang,
  onOpenLangModal,
  scenario,
  showScenarios,
  onScenarioChange,
  isOffline,
  simulateOffline,
  onToggleOffline,
  isDaylightMode,
  onToggleTheme,
  isDeviceFrameView,
  onToggleDeviceFrame,
  onOpenPitchModal,
}) => {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const currentLangMeta = SUPPORTED_LANGUAGES.find((l) => l.code === currentLang) || SUPPORTED_LANGUAGES[0];

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm">
      {/* Top Ministry / Institutional Strip */}
      <div className="bg-slate-900 text-slate-300 px-4 py-1.5 text-[11px] font-medium flex flex-wrap gap-2 justify-between items-center border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <div className="flex items-center space-x-1 text-white font-bold tracking-tight">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
            <span>SIH prototype</span>
          </div>
          <span className="text-slate-600">|</span>
          <span className="hidden sm:inline text-slate-400">
            Marine intelligence demonstration
          </span>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          {/* SIH Pitch Walkthrough */}
          <button
            onClick={onOpenPitchModal}
            className="flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold transition-all shadow-sm"
          >
            <Award className="w-3 h-3" />
            <span>Judge Pitch</span>
          </button>

          {/* Scenario Trigger */}
          {showScenarios && <div className="flex items-center space-x-1 bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
            <span className="text-[10px] text-slate-400 font-semibold hidden md:inline">Test Scenario:</span>
            <select
              value={scenario}
              aria-label="Demo scenario"
              onChange={(e) => onScenarioChange(e.target.value as SystemScenario)}
              className="max-w-[136px] sm:max-w-none bg-transparent text-[11px] text-slate-200 font-bold focus:outline-none cursor-pointer"
            >
              <option value="normal" className="bg-slate-900 text-white">Normal conditions</option>
              <option value="high_pfz_rough_sea" className="bg-slate-900 text-white">High PFZ, rough seas</option>
              <option value="cyclone_alert" className="bg-slate-900 text-white">Cyclone alert</option>
              <option value="restricted_zone_surge" className="bg-slate-900 text-white">Restricted zone</option>
            </select>
          </div>}

          {/* Daylight/Night Toggle */}
          <button
            onClick={onToggleTheme}
            className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 hover:bg-slate-700 transition-all"
            title="Toggle theme"
          >
            {isDaylightMode ? (
              <>
                <Sun className="w-3 h-3 text-amber-400" />
                <span className="hidden sm:inline">Day</span>
              </>
            ) : (
              <>
                <Moon className="w-3 h-3 text-sky-400" />
                <span className="hidden sm:inline">Night</span>
              </>
            )}
          </button>

          {/* Connectivity Status */}
          <button
            onClick={onToggleOffline}
            aria-pressed={simulateOffline}
            aria-label="Toggle offline preview"
            className={`flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-all border ${
              isOffline
                ? 'bg-amber-950 text-amber-300 border-amber-800'
                : 'bg-emerald-950 text-emerald-300 border-emerald-800'
            }`}
          >
            {isOffline ? <WifiOff className="w-3 h-3 text-amber-400" /> : <Wifi className="w-3 h-3 text-emerald-400" />}
            <span className="hidden sm:inline">{isOffline ? (simulateOffline ? 'PREVIEW' : 'OFFLINE') : 'OFFLINE PREVIEW'}</span>
          </button>
        </div>
      </div>

      {/* Main Header Toolbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          {/* Logo & Portal Branding */}
          <div className="flex min-w-0 items-center space-x-2 sm:space-x-3">
            <div className="w-9 h-9 rounded-xl bg-sky-700 flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <span className="truncate font-extrabold text-lg text-slate-900 dark:text-white tracking-tight">
                  {t.app_title}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-0.5 hidden sm:block truncate">
                {t.app_subtitle}
              </p>
            </div>
          </div>

          {/* Clean Role Navigation Tabs (Desktop) */}
          <nav className="hidden lg:flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => onRoleChange('fisherman')}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                currentRole === 'fisherman'
                  ? 'bg-sky-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Anchor className="w-3.5 h-3.5" />
              <span>{t.role_fisherman}</span>
            </button>

            <button
              onClick={() => onRoleChange('authority')}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                currentRole === 'authority'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{t.role_authority}</span>
            </button>

            <button
              onClick={() => onRoleChange('researcher')}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                currentRole === 'researcher'
                  ? 'bg-purple-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{t.role_researcher}</span>
            </button>

            <button
              onClick={() => onRoleChange('data_fusion')}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                currentRole === 'data_fusion'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{t.role_data_fusion}</span>
            </button>
          </nav>

          {/* Right Action Controls: Device Mode Switcher & Language Trigger */}
          <div className="flex shrink-0 items-center space-x-1 sm:space-x-2">
            {/* Mobile / Desktop View Toggle */}
            <button
              onClick={onToggleDeviceFrame}
              className={`flex items-center space-x-1.5 px-2 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                isDeviceFrameView
                  ? 'bg-sky-700 text-white border-sky-600'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700'
              }`}
              title="Toggle smartphone simulation view"
            >
              {isDeviceFrameView ? (
                <>
                  <Monitor className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Full Desktop</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span className="hidden sm:inline">Phone View</span>
                  <span className="sm:hidden">App</span>
                </>
              )}
            </button>

            {/* Language Picker */}
            <button
              onClick={onOpenLangModal}
              aria-label={`Select language (${currentLangMeta.nativeLabel})`}
              className="flex items-center space-x-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition-all"
            >
              <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden sm:inline">{currentLangMeta.nativeLabel}</span>
              <span className="text-[10px] text-slate-500 uppercase font-mono sm:hidden">{currentLang}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
