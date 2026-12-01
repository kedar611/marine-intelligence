import { useState } from 'react';
import { PhoneCall, X } from 'lucide-react';
import { useLocale } from '../i18n/LocaleProvider';
import type { UserLocation } from '../services/liveForecast';
import { Modal } from './Modal';

export function EmergencyModal({ location, findLocation, onClose }: {
  location: UserLocation | null;
  findLocation: () => Promise<UserLocation>;
  onClose: () => void;
}) {
  const { tr } = useLocale();
  const [position, setPosition] = useState(location);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const coordinates = position && `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}`;

  async function updatePosition() {
    setLocating(true);
    setError('');
    try { setPosition(await findLocation()); }
    catch (cause) {
      if (cause instanceof Error) setError(cause.message);
    } finally { setLocating(false); }
  }

  return (
    <Modal titleId="emergency-title" onClose={onClose}>
      <div className="w-full max-w-md space-y-3 rounded-2xl border border-red-500 bg-white p-4 text-slate-900 shadow-xl dark:bg-slate-900 dark:text-white sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="emergency-title" className="text-lg font-extrabold">SOS</h2>
          <button type="button" onClick={onClose} aria-label={tr("Close SOS dialog")}
            className="touch-target grid shrink-0 place-items-center rounded-lg p-2 hover:bg-slate-200 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
        </div>
        <p className="text-sm">{tr("For a real maritime emergency, call for help using your marine radio on VHF Channel 16.")}</p>
        <a href="tel:112" className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-3 py-2.5 text-sm font-bold text-white">
          <PhoneCall className="h-4 w-4 shrink-0" /> {tr("Call 112 in India")}
        </a>
        <p className="text-xs">{tr("Tell the responder your position. This app does not send an SOS message.")}</p>
        {coordinates && <p className="text-sm font-bold break-words">{tr("Your location")} · <span className="select-all font-mono">{coordinates}</span>
          <span className="block text-xs font-normal">{tr("Location accuracy about {0} m", Math.round(position.accuracy))}</span></p>}
        <button type="button" disabled={locating} onClick={() => void updatePosition()}
          className="touch-target rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-700">
          {locating ? tr("Finding location…") : position ? tr("Update location") : tr("Use my location")}
        </button>
        {error && <p role="alert" className="text-xs">{tr(error)}</p>}
      </div>
    </Modal>
  );
}
