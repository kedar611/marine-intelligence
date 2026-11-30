import { useLocale } from '../i18n/LocaleProvider';
import React, { useState } from 'react';
import { OceanGridCell, CatchReport } from '../types/marine';
import { Fish, X, Send, CheckCircle2 } from 'lucide-react';
import { Modal } from './Modal';
import { demoTimestamp, formatRecordedTime } from '../services/localStorage';

interface CatchReportModalProps {
  onClose: () => void;
  selectedCell: OceanGridCell;
  reports: CatchReport[];
  onSubmitReport: (report: CatchReport) => boolean;
}

export const CatchReportModal: React.FC<CatchReportModalProps> = ({
  onClose,
  selectedCell,
  reports,
  onSubmitReport,
}) => {
  const { tr, locale } = useLocale();
  const [fishermanName, setFishermanName] = useState('');
  const [boatNumber, setBoatNumber] = useState('');
  const [species, setSpecies] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [notes, setNotes] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const catchWeightKg = Number(weightKg);
    if (!fishermanName.trim() || !boatNumber.trim() || !species.trim() ||
        !weightKg || !Number.isFinite(catchWeightKg) || catchWeightKg < 0) {
      setError("Enter a name, boat number, species and a nonnegative catch weight.");
      return;
    }
    const newReport: CatchReport = {
      id: `CR-${crypto.randomUUID()}`,
      fishermanName: fishermanName.trim(),
      boatNumber: boatNumber.trim(),
      cellId: selectedCell.cellId,
      species: species.trim(),
      catchWeightKg,
      seaConditionObserved: notes.trim(),
      timestamp: demoTimestamp(),
    };

    if (!onSubmitReport(newReport)) {
      setError("This browser could not save the report. Check that browser storage is enabled.");
      return;
    }
    setError('');
    setIsSuccess(true);
  };

  return (
    <Modal titleId="catch-report-title" onClose={onClose}>
      <div className="relative w-full max-w-lg max-h-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-y-auto">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 border-b border-slate-800 flex justify-between items-center gap-2">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-sky-700 text-white">
              <Fish className="w-5 h-5" />
            </div>
            <div>
              <h2 id="catch-report-title" className="text-sm font-extrabold">{tr("Catch report")}</h2>
              <p className="text-[11px] text-slate-400">{tr("Sector {0} · Saved in this browser", selectedCell.cellId)}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label={tr("Close catch report")} className="touch-target grid shrink-0 place-items-center rounded-lg bg-slate-800 p-1.5 text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          {isSuccess ? (
            <div role="status" className="py-4 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto animate-bounce" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{tr("Catch saved")}</h3>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2">
                <div>
                  <label htmlFor="catch-name" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Fisherman / Craft Name")}</label>
                  <input
                    id="catch-name"
                    type="text"
                    value={fishermanName}
                    onChange={(e) => setFishermanName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-sky-600"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="catch-boat" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Registration No.")}</label>
                  <input
                    id="catch-boat"
                    type="text"
                    value={boatNumber}
                    onChange={(e) => setBoatNumber(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-sky-600"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2">
                <div>
                  <label htmlFor="catch-species" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Dominant Species")}</label>
                  <input
                    id="catch-species"
                    type="text"
                    placeholder={tr(selectedCell.dominantSpecies[0] ?? "")}
                    value={species}
                    onChange={(e) => setSpecies(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-sky-600"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="catch-weight" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Catch Weight (kg)")}</label>
                  <input
                    id="catch-weight"
                    type="number"
                    min="0"
                    step="any"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-sky-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="catch-notes" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Observed Sea State & Notes")}</label>
                <textarea
                  id="catch-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-sky-600"
                />
              </div>

              {error && <p role="alert" className="text-red-700 dark:text-red-300">{tr(error)}</p>}
              <button
                type="submit"
                className="touch-target w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-bold text-xs flex items-center justify-center space-x-1.5 shadow-sm transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{tr("Submit Field Observation")}</span>
              </button>
            </>
          )}
        </form>
        {reports.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 p-4 text-xs">
            <h3 className="font-bold mb-2">{tr("Catch history for {0}", selectedCell.cellId)}</h3>
            <ul className="max-h-40 overflow-y-auto space-y-1">
              {reports.map((report) => (
                <li key={report.id}>{tr("{0} · {1} kg · {2}", tr(report.species), report.catchWeightKg, formatRecordedTime(report.timestamp, locale))}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
};
