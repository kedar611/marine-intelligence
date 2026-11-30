import { useLocale } from '../i18n/LocaleProvider';
import React, { useState } from 'react';
import { Modal } from './Modal';
import { LanguageCode } from '../types/marine';
import { SUPPORTED_LANGUAGES } from '../services/languageService';
import { Globe, X, Check } from 'lucide-react';

interface LanguageModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLang: LanguageCode;
  onSelectLang: (lang: LanguageCode) => Promise<void>;
}

export const LanguageModal: React.FC<LanguageModalProps> = ({
  isOpen,
  onClose,
  currentLang,
  onSelectLang,
}) => {
  const { tr } = useLocale();
  const [switching, setSwitching] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!isOpen) return null;

  const handleSelect = async (code: LanguageCode) => {
    setSwitching(true);
    setFailed(false);
    try {
      await onSelectLang(code);
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <Modal titleId="language-title" onClose={onClose}>
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 p-3 text-white sm:p-4">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-sky-700 text-white">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 id="language-title" className="text-sm font-extrabold">{tr("Select language")}</h2>
              <p className="text-[11px] text-slate-400">{tr("10 Indian Coastal Regional Languages")}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={tr("Close dialog")}
            className="touch-target grid place-items-center rounded-lg bg-slate-800 p-1.5 text-slate-400 transition-colors hover:bg-slate-700 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language Grid */}
        <div className="grid min-h-0 grid-cols-1 gap-2.5 overflow-y-auto p-3 sm:grid-cols-2 sm:p-4">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = currentLang === lang.code;
            return (
              <button
                key={lang.code}
                onClick={() => void handleSelect(lang.code)}
                disabled={switching}
                className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                  isSelected
                    ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-600 shadow-sm ring-2 ring-sky-500/30'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750'
                }`}
              >
                <div>
                  <div lang={lang.code} className="text-base font-extrabold text-slate-900 dark:text-white">
                    {lang.nativeLabel}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                    {tr(lang.label)} • <span className="text-sky-700 dark:text-sky-400 font-bold">{tr(lang.region)}</span>
                  </div>
                </div>

                {isSelected && (
                  <div className="w-5 h-5 rounded-full bg-sky-700 text-white flex items-center justify-center flex-shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {switching && <p role="status" className="px-4 py-2 text-sm">{tr("Switching language…")}</p>}
        {failed && <p role="alert" className="px-4 py-2 text-sm">{tr("Could not load the selected language. Try again.")}</p>}
        {/* Footer */}
        <div className="p-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 text-center text-[11px] text-slate-500 dark:text-slate-400 font-medium">{tr("Changing the language updates translated labels and selects the voice for forecast and exercise playback.")}</div>
      </div>
    </Modal>
  );
};
