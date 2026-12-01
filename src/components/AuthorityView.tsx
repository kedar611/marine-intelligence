import { useLocale } from '../i18n/LocaleProvider';
import React, { useState } from 'react';
import {
  OceanGridCell,
  AuthorityAdvisory,
  VesselTrack
} from '../types/marine';
import { InteractiveOceanMap } from './InteractiveOceanMap';
import { SafetyModelService } from '../services/aiModelsService';
import { demoTimestamp, formatRecordedTime } from '../services/localStorage';
import {
  ShieldAlert,
  Radio,
  Send,
  Compass,
  Eye,
  Bell
} from 'lucide-react';

interface AuthorityViewProps {
  allCells: OceanGridCell[];
  selectedCell: OceanGridCell;
  onSelectCell: (cell: OceanGridCell) => void;
  advisories: AuthorityAdvisory[];
  onAddAdvisory: (advisory: AuthorityAdvisory) => Promise<boolean>;
  vessels: VesselTrack[];
  isOffline: boolean;
  isSosActive: boolean;
  isInsideDeviceFrame?: boolean;
}

export const AuthorityView: React.FC<AuthorityViewProps> = ({
  allCells,
  selectedCell,
  onSelectCell,
  advisories,
  onAddAdvisory,
  vessels,
  isOffline,
  isSosActive,
  isInsideDeviceFrame = false,
}) => {
  const { tr, locale } = useLocale();
  const [advisoryTitle, setAdvisoryTitle] = useState('');
  const [advisoryMsg, setAdvisoryMsg] = useState('');
  const [advisorySeverity, setAdvisorySeverity] = useState<AuthorityAdvisory['severity']>('WARNING');
  const [targetSector, setTargetSector] = useState('all');
  const [saveStatus, setSaveStatus] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSaveAdvisory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advisoryTitle.trim() || !advisoryMsg.trim()) {
      setSaveStatus("Enter an advisory title and message.");
      return;
    }

    const newAdv: AuthorityAdvisory = {
      id: `ADV-${crypto.randomUUID()}`,
      title: advisoryTitle.trim(),
      severity: advisorySeverity,
      issuedBy: "Local demo",
      targetRegion: targetSector === 'all' ? "All grids" : "Cell " + targetSector,
      message: advisoryMsg.trim(),
      affectedCells: targetSector === 'all' ? allCells.map((cell) => cell.cellId) : [targetSector],
      timestamp: demoTimestamp(),
      active: true,
    };

    setSaving(true);
    const saved = await onAddAdvisory(newAdv);
    setSaving(false);
    if (!saved) {
      setSaveStatus("Could not save the advisory. Check your connection and authority session.");
      return;
    }
    setAdvisoryTitle('');
    setAdvisoryMsg('');
    setSaveStatus("Demo advisory published.");
  };

  // Stats
  const assessedCells = allCells.map((cell) => ({ cell, status: SafetyModelService.evaluateSafety(cell).status }));
  const unsafeCells = assessedCells.filter(({ status }) => status === 'UNSAFE');
  const activeFishingVessels = vessels.filter((v) => v.type === 'FISHING_BOAT');

  const mainLayoutCols = isInsideDeviceFrame ? 'flex flex-col space-y-4' : 'grid grid-cols-1 lg:grid-cols-3 gap-6';

  return (
    <div className="space-y-4">
      {/* Top Banner: Authority Command Deck */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex min-w-0 max-w-full items-center space-x-3">
          <div className="p-2.5 bg-amber-100 dark:bg-amber-950/60 rounded-2xl text-amber-700 dark:text-amber-400 flex-shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 uppercase tracking-wider">{tr("Coast Guard & Maritime Command")}</span>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 break-words">{tr("Coastal Hazard & Radar Control")}</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 break-words">{tr("Sample vessel tracks, hazard zones and demo advisories")}</p>
          </div>
        </div>

        {/* Quick Stats Counter */}
        <div className="grid w-full grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/80 sm:w-auto">
          <div className="min-w-0 break-words text-center px-1 sm:px-2.5 border-r border-slate-200 dark:border-slate-700">
            <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">{activeFishingVessels.length}</div>
            <div className="text-[11px] text-slate-600 font-bold dark:text-slate-300">{tr("Crafts")}</div>
          </div>
          <div className="min-w-0 break-words text-center px-1 sm:px-2.5 border-r border-slate-200 dark:border-slate-700">
            <div className="text-base font-extrabold text-red-600 dark:text-red-400">{unsafeCells.length}</div>
            <div className="text-[11px] text-slate-600 font-bold dark:text-slate-300">{tr("Hazards")}</div>
          </div>
          <div className="min-w-0 break-words text-center px-1 sm:px-2.5">
            <div className="text-base font-extrabold text-amber-600 dark:text-amber-400">{advisories.length}</div>
            <div className="text-[11px] text-slate-600 font-bold dark:text-slate-300">{tr("Advisories")}</div>
          </div>
        </div>
      </div>

      {/* Main Layout: Map + Broadcast Form */}
      <div className={mainLayoutCols}>
        {/* Map & Sector Risk Status (2 Cols on Desktop) */}
        <div className="w-full min-w-0 space-y-3 lg:col-span-2">
          <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1 px-1">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
              <Compass className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{tr("Coastal Risk Heatmap & Vessel Traffic")}</span>
            </h2>
            <span className="text-[10px] text-slate-500">{tr("Sample AIS tracks")}</span>
          </div>

          <InteractiveOceanMap
            gridCells={allCells}
            selectedCell={selectedCell}
            onSelectCell={onSelectCell}
            vessels={vessels}
            initialLayer="safety"
            isOffline={isOffline}
            isSosActive={isSosActive}
            isInsideDeviceFrame={isInsideDeviceFrame}
          />

          {/* Sector Risk Grid Overview */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-2.5">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
              <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>{tr("Sector Risk Assessment Matrix")}</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {assessedCells.map(({ cell: c, status }) => {
                return (
                  <button
                    key={c.cellId}
                    onClick={() => onSelectCell(c)}
                    className={`min-w-0 p-2.5 rounded-2xl border text-left transition-all ${
                      selectedCell.cellId === c.cellId
                        ? 'ring-2 ring-sky-500 bg-sky-50 dark:bg-sky-950/60 border-sky-400'
                        : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-xs text-slate-900 dark:text-white">{tr("Cell {0}", c.cellId)}</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          status === 'UNSAFE'
                            ? 'bg-red-500'
                            : status === 'MODERATE'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                      />
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">{tr("{0} · {1} m · {2} km/h", tr(status), c.waveHeight, c.windSpeed)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Broadcast Marine Emergency Advisory Form (1 Col on Desktop, Stacked on Mobile) */}
        <div className="w-full min-w-0 space-y-3">
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-center space-x-2 pb-2 border-b border-slate-200 dark:border-slate-700">
              <div className="p-1.5 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400">
                <Radio className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">{tr("Create demo advisory")}</h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">{tr("Shared as an exercise advisory.")}</p>
              </div>
            </div>

            {saveStatus && <p role="status" className="text-xs font-semibold">{tr(saveStatus)}</p>}

            <form onSubmit={handleSaveAdvisory} className="space-y-2.5 text-xs">
              <div>
                <label htmlFor="advisory-title" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Advisory Title")}</label>
                <input
                  id="advisory-title"
                  maxLength={120}
                  type="text"
                  value={advisoryTitle}
                  onChange={(e) => setAdvisoryTitle(e.target.value)}
                  placeholder={tr("e.g. Squall Warning near Sector B2")}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                <div>
                  <label htmlFor="advisory-severity" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Severity Level")}</label>
                  <select
                    id="advisory-severity"
                    value={advisorySeverity}
                    onChange={(e) => setAdvisorySeverity(e.target.value as AuthorityAdvisory['severity'])}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="ADVISORY">{tr("ℹ️ Advisory")}</option>
                    <option value="WARNING">{tr("⚠️ Warning")}</option>
                    <option value="EMERGENCY">{tr("🚨 Emergency")}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="advisory-target" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Target Sector")}</label>
                  <select
                    id="advisory-target"
                    value={targetSector}
                    onChange={(e) => setTargetSector(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="all">{tr("All grids")}</option>
                    {allCells.map(({ cellId }) => <option key={cellId} value={cellId}>{tr("Cell {0}", cellId)}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="advisory-message" className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">{tr("Message")}</label>
                <textarea
                  id="advisory-message"
                  maxLength={1500}
                  value={advisoryMsg}
                  onChange={(e) => setAdvisoryMsg(e.target.value)}
                  placeholder={tr("e.g. Wave height expected to exceed 2.5m after 12:00. Return to port.")}
                  rows={3}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isOffline || saving}
                className="touch-target w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs rounded-xl shadow-sm flex items-center justify-center space-x-1.5 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{saving ? tr("Saving…") : tr("Save demo advisory")}</span>
              </button>
            </form>
          </div>

          {/* Active Advisories Log */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-600" />
              <span>{tr("Active Advisories ({0})", advisories.length)}</span>
            </h4>

            <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
              {advisories.map((adv) => (
                <div
                  key={adv.id}
                  className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-extrabold text-slate-900 dark:text-white break-words">{tr(adv.title)}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                        adv.severity === 'EMERGENCY'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {tr(adv.severity)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">{tr(adv.message)}</p>
                  <div className="text-[9px] text-slate-500">{adv.targetRegion.startsWith("Cell ") ? tr("Cell {0}", adv.targetRegion.substring(5)) : tr(adv.targetRegion)} · {formatRecordedTime(adv.timestamp, locale)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
