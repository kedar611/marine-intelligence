import { useLocale } from '../i18n/LocaleProvider';
import React, { useEffect, useRef, useState } from 'react';
import {
  OceanGridCell,
  AgentDecisionResult,
  AuthorityAdvisory,
  LanguageCode,
  VesselTrack
} from '../types/marine';
import { TRANSLATIONS, SUPPORTED_LANGUAGES } from '../services/languageService';
import { formatRecordedTime } from '../services/localStorage';
import { InteractiveOceanMap } from './InteractiveOceanMap';
import {
  Volume2,
  VolumeX,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Fish,
  Clock,
  Compass,
  Send,
  CheckCircle2,
  PhoneCall,
  Mic,
  Info,
  Fuel,
  Globe
} from 'lucide-react';

interface FishermanViewProps {
  decision: AgentDecisionResult;
  selectedCell: OceanGridCell;
  allCells: OceanGridCell[];
  onSelectCell: (cell: OceanGridCell) => void;
  currentLang: LanguageCode;
  onSelectLang?: (lang: LanguageCode) => void;
  onOpenLanguageModal?: () => void;
  isOffline: boolean;
  vessels: VesselTrack[];
  advisories: AuthorityAdvisory[];
  onOpenCatchModal: () => void;
  onOpenSosModal: () => void;
  onOpenReasoningModal: () => void;
  isPlayingAudio: boolean;
  onToggleAudio: () => void;
  isInsideDeviceFrame?: boolean;
  isSosActive?: boolean;
  focusMap?: boolean;
}

export const FishermanView: React.FC<FishermanViewProps> = ({
  decision,
  selectedCell,
  allCells,
  onSelectCell,
  currentLang,
  onSelectLang,
  onOpenLanguageModal,
  isOffline,
  vessels,
  advisories,
  onOpenCatchModal,
  onOpenSosModal,
  onOpenReasoningModal,
  isPlayingAudio,
  onToggleAudio,
  isInsideDeviceFrame = false,
  isSosActive = false,
  focusMap = false,
}) => {
  const { tr, locale } = useLocale();
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const [voiceQueryInput, setVoiceQueryInput] = useState('');
  const [askedQuery, setAskedQuery] = useState('');
  const mapHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!focusMap) return;
    mapHeading.current?.focus({ preventScroll: true });
    mapHeading.current?.scrollIntoView({ block: 'start' });
  }, [focusMap]);

  const statusTheme = {
    SAFE_TO_GO: {
      bg: 'bg-emerald-700 text-white',
      badge: 'bg-emerald-800 text-emerald-100 border border-emerald-600',
      title: t.status_suitable,
      sub: decision.decisionRationale,
      icon: <ShieldCheck className="w-7 h-7 text-white" />,
    },
    MODERATE_CAUTION: {
      bg: 'bg-amber-600 text-white',
      badge: 'bg-amber-700 text-amber-100 border border-amber-500',
      title: t.status_moderate,
      sub: decision.decisionRationale,
      icon: <AlertTriangle className="w-7 h-7 text-white" />,
    },
    DANGER_DO_NOT_GO: {
      bg: 'bg-red-700 text-white',
      badge: 'bg-red-800 text-red-100 border border-red-600',
      title: t.status_unsafe,
      sub: decision.decisionRationale || tr("Hazardous sea state or active restricted zone. Stay in harbor."),
      icon: <ShieldAlert className="w-7 h-7 text-white" />,
    },
  }[decision.verdictBadge];

  const grid4Cols = isInsideDeviceFrame ? 'grid-cols-2 gap-2.5' : 'grid-cols-2 lg:grid-cols-4 gap-3.5';
  const mainGridCols = isInsideDeviceFrame ? 'flex flex-col space-y-4' : 'grid grid-cols-1 lg:grid-cols-3 gap-5';

  return (
    <div className="space-y-4">
      {/* Telemetry & Language Selector Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-bold text-sky-700 dark:text-sky-400">{tr("Sample marine grid")}</span>
          <span>•</span>
          <span className="font-mono text-[10px]">{tr("Scenario snapshot: {0}", formatRecordedTime(selectedCell.lastUpdated, locale))}</span>
        </div>

        {/* Mobile & Desktop Language Selector */}
        {onSelectLang && (
          <div className="flex items-center space-x-1.5 overflow-x-auto py-1 no-scrollbar text-xs">
            <div className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 text-[11px] font-bold flex-shrink-0 pr-1">
              <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden sm:inline">{tr("Language:")}</span>
            </div>
            {SUPPORTED_LANGUAGES.map((lang) => {
              const isActive = currentLang === lang.code;
              return (
                <button
                  key={lang.code}
                  onClick={() => onSelectLang(lang.code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex-shrink-0 border ${
                    isActive
                      ? 'bg-sky-700 text-white border-sky-700 shadow-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                  title={`${lang.label} (${lang.region})`}
                >
                  {lang.nativeLabel}
                </button>
              );
            })}
            {onOpenLanguageModal && (
              <button
                onClick={onOpenLanguageModal}
                className="px-2 py-1 rounded-lg text-[11px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-800 hover:bg-sky-100 flex-shrink-0"
              >{tr("+ More")}</button>
            )}
          </div>
        )}
      </div>

      {/* 1. HERO MARITIME SAFETY STATUS BANNER */}
      <div className={`rounded-2xl p-4 sm:p-5 ${statusTheme.bg} shadow-sm`}>
        <div className="flex flex-col space-y-3.5">
          <div className="flex items-start space-x-3">
            <div className="p-2 bg-black/20 rounded-xl flex-shrink-0">
              {statusTheme.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider mb-1 ${statusTheme.badge}`}>
                {decision.verdictBadge === 'SAFE_TO_GO' ? tr("DISPATCH APPROVED") : decision.verdictBadge === 'MODERATE_CAUTION' ? tr("CAUTION") : tr("NO-GO ADVISORY")}
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight leading-snug">
                {statusTheme.title}
              </h1>
              <p className="text-xs text-white/90 mt-0.5 leading-relaxed">
                {statusTheme.sub}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={onToggleAudio}
              className={`touch-target flex min-w-0 flex-1 basis-36 items-center justify-center gap-2 break-words py-2.5 px-4 rounded-xl font-bold text-xs shadow-sm transition-all ${
                isPlayingAudio
                  ? 'bg-amber-300 text-slate-950 animate-pulse'
                  : 'bg-white text-slate-900 hover:bg-slate-100'
              }`}
            >
              {isPlayingAudio ? (
                <>
                  <VolumeX className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{tr("Stop Speaking")}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 shrink-0 text-sky-700" />
                  <span>{t.listen_audio}</span>
                </>
              )}
            </button>

            <button
              onClick={onOpenReasoningModal}
              className="touch-target flex min-w-0 flex-1 basis-36 items-center justify-center gap-1.5 break-words py-2.5 px-3.5 rounded-xl bg-black/20 hover:bg-black/30 text-xs font-semibold text-white border border-white/20"
            >
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>{t.btn_inspect_reasoning}</span>
            </button>
          </div>
        </div>


      </div>

      {/* 2. SUMMARY METRIC TILES */}
      <div className={`grid ${grid4Cols}`}>
        {/* Safety Score */}
        <div className="bg-white dark:bg-slate-800 min-w-0 break-words p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t.safety_score}</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          </div>
          <div className="mt-1 flex items-baseline space-x-1">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{decision.safetyScore}</span>
            <span className="text-slate-400 text-xs font-semibold">/100</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-1.5 mt-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                decision.safetyScore >= 75
                  ? 'bg-emerald-600'
                  : decision.safetyScore >= 50
                  ? 'bg-amber-500'
                  : 'bg-red-600'
              }`}
              style={{ width: `${decision.safetyScore}%` }}
            />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{tr("Wave:")} <strong className="text-slate-700 dark:text-slate-200">{selectedCell.waveHeight}m</strong> {tr("• Wind:")} <strong className="text-slate-700 dark:text-slate-200">{tr("{0}kph", selectedCell.windSpeed)}</strong>
          </div>
        </div>

        {/* Best PFZ */}
        <div className="bg-white dark:bg-slate-800 min-w-0 break-words p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{tr("PFZ suitability")}</span>
            <Fish className="w-4 h-4 text-sky-600 dark:text-sky-400 flex-shrink-0" />
          </div>
          <div className="mt-1">
            <span className="text-xl font-extrabold text-sky-700 dark:text-sky-300">{tr("{0} km offshore", decision.bestCell.distanceFromCoastKm)}</span>
            <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300 mt-0.5">{tr("Cell")} {decision.bestCell.cellId} {tr("· Score:")} <span className="text-emerald-600 dark:text-emerald-400">{decision.pfzSuitabilityScore}%</span>
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{tr("Chl:")} <strong className="text-slate-700 dark:text-slate-200">{selectedCell.chlorophyll}</strong> {tr("• SST:")} <strong className="text-slate-700 dark:text-slate-200">{selectedCell.sst}°C</strong>
          </div>
        </div>

        {/* Best Window */}
        <div className="bg-white dark:bg-slate-800 min-w-0 break-words p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t.best_window}</span>
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
          </div>
          <div className="mt-1">
            <span className="text-xl font-extrabold text-amber-700 dark:text-amber-400">
              {decision.bestFishingWindow}
            </span>
            <div className="text-[10px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">{tr("Departure in this scenario")}</div>
          </div>
          <div className="text-xs text-amber-700 dark:text-amber-400 font-semibold mt-1.5">
            ⏱️ {t.return_before}: <strong className="text-slate-900 dark:text-white">{decision.returnBefore}</strong>
          </div>
        </div>

        {/* Illustrative route distance */}
        <div className="bg-white dark:bg-slate-800 min-w-0 break-words p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{tr("Sample route")}</span>
            <Fuel className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          </div>
          <div className="mt-1">
            <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
              {decision.recommendedRoute ? decision.recommendedRoute.distanceKm + " km" : tr("Unavailable")}
            </span>
            <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
              {decision.recommendedRoute ? "~" + decision.recommendedRoute.estimatedTimeMinutes + " min outbound at 8.5 kn" : tr("Departure blocked in this scenario")}
            </div>
          </div>

        </div>
      </div>

      {advisories.length > 0 && (
        <section aria-label={tr("Demo advisories")} className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <h2 className="text-sm font-bold mb-2">{tr("Demo advisories for Cell {0}", selectedCell.cellId)}</h2>
          <ul className="space-y-2 text-xs">
            {advisories.map((advisory) => (
              <li key={advisory.id}><strong>{tr(advisory.severity)} · {tr(advisory.title)}</strong><p>{tr(advisory.message)}</p></li>
            ))}
          </ul>
        </section>
      )}

      {/* 3. MAP + SIDEBAR */}
      <div className={mainGridCols}>
        {/* Map Container */}
        <div className="min-w-0 space-y-2 w-full lg:col-span-2">
          <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1 px-1">
            <h2 ref={mapHeading} tabIndex={-1} className="grid-map-heading text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
              <Compass className="w-4 h-4 shrink-0 text-sky-700 dark:text-sky-400" />
              <span>{tr("Marine map and sample route")}</span>
            </h2>
            <span className="text-[10px] text-slate-500">{tr("Tap cell to inspect")}</span>
          </div>

          <InteractiveOceanMap
            gridCells={allCells}
            selectedCell={selectedCell}
            onSelectCell={onSelectCell}
            sampleRoute={{ path: decision.recommendedRoute, caution: decision.verdictBadge === 'MODERATE_CAUTION',
              rationale: decision.decisionRationale }}
            vessels={vessels}
            isOffline={isOffline}
            isSosActive={isSosActive}
            isInsideDeviceFrame={isInsideDeviceFrame}
          />

          {decision.avoidInstructions.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 flex items-start space-x-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-[11px] leading-tight">
                <strong>{t.avoid_corridor}:</strong> {decision.avoidInstructions.join(' • ')}
              </div>
            </div>
          )}
        </div>

        {/* Hourly Forecast & Species Side Panels */}
        <div className="min-w-0 space-y-3 w-full">
          {/* Hourly Timeline */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center space-x-1.5 mb-2.5">
              <Clock className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
              <span>{tr("Simulated safety timeline")}</span>
            </h3>

            <div className="space-y-1.5">
              {decision.hourlyForecast.map((item) => (
                <div
                  key={item.time}
                  className={`p-2 rounded-xl border grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-start gap-2 text-xs ${
                    item.status === 'SAFE'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : item.status === 'MODERATE'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                  }`}
                >
                  <div className="min-w-0 break-words">
                    <div className="font-bold">{item.time}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">{item.note}</div>
                  </div>
                  <div className="max-w-[7rem] break-words text-right">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                        item.status === 'SAFE'
                          ? 'bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200'
                          : item.status === 'MODERATE'
                          ? 'bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200'
                          : 'bg-red-200 dark:bg-red-900 text-red-900 dark:text-red-200'
                      }`}
                    >
                      {tr(item.status)}
                    </span>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{tr("{0} m · {1} km/h", item.waveHeight.toFixed(1), item.windSpeed)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Likely Species */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center space-x-1.5 mb-2">
              <Fish className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
              <span>{tr("{0} (Sector {1})", t.species_likely, selectedCell.cellId)}</span>
            </h3>

            <div className="space-y-1.5">
              {selectedCell.dominantSpecies.map((species) => (
                <div key={species} className="bg-slate-50 dark:bg-slate-900/60 p-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-600 flex-shrink-0"></span>
                    <span className="min-w-0 break-words font-semibold text-slate-800 dark:text-slate-200">{tr(species)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Catch Report & SOS Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOpenCatchModal}
              className="touch-target flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-2 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-sky-600"
            >
              <Send className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="min-w-0 break-words">{t.btn_submit_catch}</span>
            </button>

            <button
              onClick={onOpenSosModal}
              className="touch-target flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-red-700 px-2 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-600"
            >
              <PhoneCall className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="min-w-0 break-words">{tr("SOS drill")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. CONVERSATIONAL ASSISTANT */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-2.5">
        <div className="flex items-center space-x-1.5">
          <div className="p-1 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
            <Mic className="w-3.5 h-3.5 shrink-0" />
          </div>
          <h3 className="text-xs font-bold text-slate-900 dark:text-white">{tr("Sample data assistant")}</h3>
        </div>

        <div className="flex items-center space-x-1.5">
          <input
            type="text"
            value={voiceQueryInput}
            onChange={(e) => setVoiceQueryInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setAskedQuery(voiceQueryInput.trim())}
            aria-label={tr("Ask about the selected cell")}
            placeholder={tr("Ask about safety, waves or fishing conditions")}
            className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-600 min-w-0"
          />
          <button
            onClick={() => setAskedQuery(voiceQueryInput.trim())}
            disabled={!voiceQueryInput.trim()}
            className="touch-target max-w-[45%] break-words px-3.5 py-2 bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold rounded-xl shadow-sm flex-shrink-0"
          >{tr("Ask")}</button>
        </div>

        {askedQuery && (
          <div className="p-2.5 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-xl text-[11px] text-sky-950 dark:text-sky-100 flex items-start space-x-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 flex-shrink-0 mt-0.5" />
            <div role="status" className="leading-snug">
              {/tomorrow|forecast|today|live/i.test(askedQuery)
                ? tr("This demo uses sample observations. Check an official marine forecast for current or future conditions.")
                : /saf(e|ety)|fish|go|मासेमारी|मछली/i.test(askedQuery)
                  ? tr("Cell ") + selectedCell.cellId + ": " + statusTheme.title + ". " + decision.decisionRationale
                  : /wave|wind|tide|temp|sst|chlorophyll|sea|condition/i.test(askedQuery)
                    ? tr("Sample data for ") + selectedCell.cellId + tr(": waves ") + selectedCell.waveHeight + " m, wind " + selectedCell.windSpeed + " km/h, SST " + selectedCell.sst + tr("°C, tide ") + selectedCell.tide + "."
                    : tr("Try asking about safety, fishing, waves, wind or tide for the selected cell.")}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
