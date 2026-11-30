import { useLocale } from '../i18n/LocaleProvider';
import React from 'react';
import { PhoneCall, X } from 'lucide-react';
import { Modal } from './Modal';

interface SosModalProps {
  isOpen: boolean;
  onClose: () => void;
  isActive: boolean;
  onSetActive: (active: boolean) => void;
}

export const SosModal: React.FC<SosModalProps> = ({
  isOpen,
  onClose,
  isActive,
  onSetActive,
}) => {
  const { tr } = useLocale();
  if (!isOpen) return null;

  return (
    <Modal titleId="sos-title" onClose={onClose}>
      <div className="relative w-full max-w-md bg-[#1a0808] rounded-3xl border-2 border-red-500/60 shadow-2xl overflow-hidden p-6 text-center space-y-4">
        <button
          onClick={onClose}
          aria-label={tr("Close SOS dialog")}
          className="absolute top-4 right-4 p-1.5 rounded-xl bg-black/40 text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-16 h-16 rounded-full bg-red-500/20 border-2 border-red-500 text-red-400 flex items-center justify-center mx-auto animate-pulse">
          <PhoneCall className="w-8 h-8" />
        </div>

        <h2 id="sos-title" className="text-xl font-extrabold text-white">{tr("SOS drill")}</h2>
        <p className="text-xs text-red-200/90 leading-relaxed">{tr("For a real maritime emergency, call for help using your marine radio on VHF Channel 16.")}</p>
        <p role="status" className="text-xs text-red-100">
          {isActive ? tr("Drill active. The marker appears on the demo map only.") : tr("Start a drill to place an SOS marker on the demo map.")}
        </p>
        <button
          onClick={() => onSetActive(!isActive)}
          className="w-full py-3.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm"
        >
          {isActive ? tr("End SOS drill") : tr("Start SOS drill")}
        </button>
      </div>
    </Modal>
  );
};
