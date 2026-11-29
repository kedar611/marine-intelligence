import React from 'react';
import { AppRole, LanguageCode } from '../types/marine';
import { Anchor, ShieldAlert, Volume2, VolumeX, Globe, BarChart3, Database } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../services/languageService';

interface MobileBottomNavProps {
  currentRole: AppRole;
  onRoleChange: (role: AppRole) => void;
  currentLang: LanguageCode;
  onOpenLanguageModal: () => void;
  onPlayVoice?: () => void;
  isPlayingVoice: boolean;
  isEmbedded?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentRole,
  onRoleChange,
  currentLang,
  onOpenLanguageModal,
  onPlayVoice,
  isPlayingVoice,
  isEmbedded = false,
}) => {
  const currentLangMeta = SUPPORTED_LANGUAGES.find((l) => l.code === currentLang);

  const getShortLabel = (role: AppRole): string => {
    const map: Record<LanguageCode, Record<AppRole, string>> = {
      en: { fisherman: 'Fisherman', authority: 'Authority', researcher: 'Analytics', data_fusion: 'Grid B2' },
      hi: { fisherman: 'मछुआरा', authority: 'तटरक्षक', researcher: 'एनालिटिक्स', data_fusion: 'ग्रिड B2' },
      mr: { fisherman: 'मासेमारी', authority: 'तटरक्षक', researcher: 'एनालिटिक्स', data_fusion: 'ग्रिड B2' },
      ta: { fisherman: 'மீனவர்', authority: 'அதிகாரி', researcher: 'ஆராய்ச்சி', data_fusion: 'கட்டம் B2' },
      te: { fisherman: 'వేట', authority: 'గార్డ్', researcher: 'విశ్లేషణ', data_fusion: 'గ్రిడ్ B2' },
      bn: { fisherman: 'জেলে', authority: 'কর্তৃপক্ষ', researcher: 'গবেষণা', data_fusion: 'গ্রিড B2' },
      gu: { fisherman: 'માછીમાર', authority: 'રક્ષક', researcher: 'એનાલિટિક્સ', data_fusion: 'ગ્રિડ B2' },
      ml: { fisherman: 'മത്സ്യത്തൊഴിലാളി', authority: 'കോസ്റ്റ് ഗാർഡ്', researcher: 'അനലിറ്റിക്സ്', data_fusion: 'ഗ്രിഡ് B2' },
      kn: { fisherman: 'ಮೀನುಗಾರ', authority: 'ರಕ್ಷಕ', researcher: 'ವಿಶ್ಲೇಷಣೆ', data_fusion: 'ಗ್ರಿಡ್ B2' },
      or: { fisherman: 'ମତ୍ସ୍ୟଜୀବୀ', authority: 'ରକ୍ଷକ', researcher: 'ଅଧ୍ୟୟନ', data_fusion: 'ଗ୍ରିଡ୍ B2' },
    };
    return map[currentLang]?.[role] || map.en[role];
  };

  const navItems: { role: AppRole; icon: React.ReactNode; label: string; activeColor: string }[] = [
    {
      role: 'fisherman',
      icon: <Anchor className="w-5 h-5" />,
      label: getShortLabel('fisherman'),
      activeColor: 'text-sky-600 dark:text-sky-400',
    },
    {
      role: 'authority',
      icon: <ShieldAlert className="w-5 h-5" />,
      label: getShortLabel('authority'),
      activeColor: 'text-amber-600 dark:text-amber-400',
    },
    {
      role: 'researcher',
      icon: <BarChart3 className="w-5 h-5" />,
      label: getShortLabel('researcher'),
      activeColor: 'text-purple-600 dark:text-purple-400',
    },
    {
      role: 'data_fusion',
      icon: <Database className="w-5 h-5" />,
      label: getShortLabel('data_fusion'),
      activeColor: 'text-teal-600 dark:text-teal-400',
    },
  ];

  const containerClasses = isEmbedded
    ? "sticky bottom-0 left-0 right-0 z-40 bg-white/98 dark:bg-slate-900/98 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 safe-area-bottom shadow-[0_-2px_16px_rgba(0,0,0,0.08)]"
    : "lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/98 dark:bg-slate-900/98 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 safe-area-bottom shadow-[0_-2px_16px_rgba(0,0,0,0.08)]";

  return (
    <>
      {/* Bottom Navigation Bar */}
      <nav aria-label="Mobile navigation" className={containerClasses}>
        <div className="flex items-center justify-around px-2 py-1.5">
          {/* Role nav items */}
          {navItems.map((item) => {
            const isActive = currentRole === item.role;
            return (
              <button
                key={item.role}
                onClick={() => onRoleChange(item.role)}
                aria-current={isActive ? "page" : undefined}
                className={`flex flex-col items-center justify-center py-1.5 px-1 sm:px-2 rounded-xl transition-all min-w-0 ${
                  isActive
                    ? `${item.activeColor} font-extrabold`
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <div className={`mb-0.5 ${isActive ? 'scale-110' : ''} transition-transform`}>
                  {item.icon}
                </div>
                <span className="text-[9px] leading-tight font-bold max-w-full truncate">{item.label}</span>
                {isActive && (
                  <div className="w-1 h-1 rounded-full bg-current mt-0.5" />
                )}
              </button>
            );
          })}

          {/* Voice button */}
          {onPlayVoice && <button
            onClick={onPlayVoice}
            className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all ${
              isPlayingVoice
                ? 'text-amber-600 dark:text-amber-400 font-extrabold'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {isPlayingVoice ? (
              <VolumeX className="w-5 h-5 mb-0.5 animate-pulse" />
            ) : (
              <Volume2 className="w-5 h-5 mb-0.5" />
            )}
            <span className="text-[9px] leading-tight">
              {isPlayingVoice ? 'Stop' : 'Listen'}
            </span>
          </button>}

          {/* Language quick-switch */}
          <button
            onClick={onOpenLanguageModal}
            aria-label="Select language"
            className="flex flex-col items-center justify-center py-1.5 px-2 rounded-xl text-slate-400 dark:text-slate-500 hover:text-sky-600 transition-all"
          >
            <div className="relative mb-0.5">
              <Globe className="w-5 h-5 text-sky-500" />
            </div>
            <span className="text-[9px] leading-tight font-bold text-sky-600 dark:text-sky-400">
              {currentLangMeta?.code.toUpperCase() || currentLang.toUpperCase()}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
