import React, { lazy, Suspense, useCallback, useState, useEffect, useMemo } from 'react';
import {
  AppRole,
  LanguageCode,
  SystemScenario,
  OceanGridCell,
  AuthorityAdvisory,
  CatchReport
} from './types/marine';
import {
  INITIAL_OCEAN_GRID,
  INITIAL_ADVISORIES,
  INITIAL_CATCH_REPORTS,
  INITIAL_VESSELS
} from './data/mockOceanGrid';
import { AgenticMarineCore } from './services/agenticCore';
import { readLocal, writeLocal } from './services/localStorage';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from './services/languageService';
import { AdvisoryPlayback } from './services/voiceService';
import { Navbar } from './components/Navbar';
import { FishermanView } from './components/FishermanView';
import { LiveConditions } from './components/LiveConditions';
import { AuthorityView } from './components/AuthorityView';
import { DataFusionInspector } from './components/DataFusionInspector';
import { AgenticReasoningModal } from './components/AgenticReasoningModal';
import { CatchReportModal } from './components/CatchReportModal';
import { SosModal } from './components/SosModal';
import { LanguageModal } from './components/LanguageModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileDeviceFrame } from './components/MobileDeviceFrame';
import { SihPitchModal } from './components/SihPitchModal';
import { Info, LocateFixed, WifiOff, RefreshCw } from 'lucide-react';

const ResearcherView = lazy(() => import('./components/ResearcherView').then((module) => ({ default: module.ResearcherView })));

export const App: React.FC = () => {
  const [currentRole, setCurrentRole] = useState<AppRole>('fisherman');
  const [showLiveConditions, setShowLiveConditions] = useState(false);
  const isLiveView = currentRole === 'fisherman' && showLiveConditions;
  const [currentLang, setCurrentLang] = useState<LanguageCode>(() => readLocal('language', 'mr',
    (value): value is LanguageCode => SUPPORTED_LANGUAGES.some(({ code }) => code === value)));
  const [scenario, setScenario] = useState<SystemScenario>('normal');
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [isConnected, setIsConnected] = useState(() => navigator.onLine);
  const isOffline = simulateOffline || !isConnected;
  const [isDaylightMode, setIsDaylightMode] = useState(() => readLocal('daylight', true,
    (value): value is boolean => typeof value === 'boolean'));
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [isDeviceFrameView, setIsDeviceFrameView] = useState(false);

  const [selectedCellId, setSelectedCellId] = useState<string>('B2');
  const [advisories, setAdvisories] = useState(() => readLocal<AuthorityAdvisory[]>('advisories', INITIAL_ADVISORIES,
    (value): value is AuthorityAdvisory[] => Array.isArray(value) && value.every((item) =>
      item && typeof item.id === 'string' && typeof item.title === 'string' && Array.isArray(item.affectedCells))));
  const [catchReports, setCatchReports] = useState(() => readLocal<CatchReport[]>('catch-reports', INITIAL_CATCH_REPORTS,
    (value): value is CatchReport[] => Array.isArray(value) && value.every((item) =>
      item && typeof item.id === 'string' && typeof item.species === 'string' && typeof item.catchWeightKg === 'number')));

  // Modals
  const [isReasoningModalOpen, setIsReasoningModalOpen] = useState(false);
  const [isCatchModalOpen, setIsCatchModalOpen] = useState(false);
  const [isSosModalOpen, setIsSosModalOpen] = useState(false);
  const [isLangModalOpen, setIsLangModalOpen] = useState(false);
  const [isPitchModalOpen, setIsPitchModalOpen] = useState(false);
  const [isSosActive, setIsSosActive] = useState(false);

  // Adjusted cells based on scenario
  const effectiveGridCells = useMemo(() => {
    return INITIAL_OCEAN_GRID.map((c) => {
      if (scenario === 'high_pfz_rough_sea' && c.cellId === 'B2') {
        return {
          ...c,
          chlorophyll: 3.1,
          waveHeight: 2.8,
          windSpeed: 38,
          pressure: 1002,
        };
      }
      if (scenario === 'cyclone_alert') {
        return {
          ...c,
          waveHeight: +(c.waveHeight + 1.8).toFixed(1),
          windSpeed: c.windSpeed + 20,
          pressure: 996,
          rainfall: c.rainfall + 25,
        };
      }
      if (scenario === 'restricted_zone_surge' && c.cellId === 'B1') {
        return {
          ...c,
          restrictedZone: true,
          restrictedZoneName: 'Naval Active Live-Fire Exercise Perimeter',
        };
      }
      return c;
    });
  }, [scenario]);

  const selectedCell = useMemo(() => {
    return effectiveGridCells.find((c) => c.cellId === selectedCellId) || effectiveGridCells[0];
  }, [effectiveGridCells, selectedCellId]);

  // Execute Agentic AI Decision Core
  const decisionResult = useMemo(() => {
    return AgenticMarineCore.executeAgenticPipeline(selectedCell, scenario);
  }, [selectedCell, scenario]);

  useEffect(() => {
    const checkConnection = () => setIsConnected(navigator.onLine);
    window.addEventListener('online', checkConnection);
    window.addEventListener('offline', checkConnection);
    return () => {
      window.removeEventListener('online', checkConnection);
      window.removeEventListener('offline', checkConnection);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = currentLang;
    writeLocal('language', currentLang);
  }, [currentLang]);

  useEffect(() => {
    writeLocal('daylight', isDaylightMode);
  }, [isDaylightMode]);

  useEffect(() => {
    setIsPlayingAudio(false);
    setVoiceError('');
    return () => AdvisoryPlayback.stop();
  }, [currentLang, decisionResult, isLiveView]);

  // Handlers
  const handleSelectCell = useCallback((cell: OceanGridCell) => {
    setSelectedCellId(cell.cellId);
  }, []);

  const handleAddAdvisory = (newAdvisory: AuthorityAdvisory) => {
    const next = [newAdvisory, ...advisories];
    if (!writeLocal('advisories', next)) return false;
    setAdvisories(next);
    return true;
  };

  const handleAddCatchReport = (newReport: CatchReport) => {
    const next = [newReport, ...catchReports];
    if (!writeLocal('catch-reports', next)) return false;
    setCatchReports(next);
    return true;
  };

  const handleScenarioChange = (next: SystemScenario) => {
    setShowLiveConditions(false);
    setScenario(next);
    setSelectedCellId(next === 'restricted_zone_surge' ? 'B1' : 'B2');
  };

  const handleToggleVoice = () => {
    if (isPlayingAudio) {
      AdvisoryPlayback.stop();
      setIsPlayingAudio(false);
    } else {
      setVoiceError('');
      setIsPlayingAudio(true);
      AdvisoryPlayback.play(
        currentLang,
        decisionResult.verdictBadge,
        (played) => {
          setIsPlayingAudio(false);
          if (!played) setVoiceError('Voice playback is unavailable in this browser. Read the advisory on screen.');
        }
      );
    }
  };

  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  // View Content Switcher
  const renderMainContent = () => (
    <>
      {currentRole === 'fisherman' && (
        <nav aria-label="Marine data mode" className="mb-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => setShowLiveConditions(true)}
            aria-pressed={isLiveView}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold ${
              isLiveView ? 'bg-sky-700 text-white' : 'bg-sky-100 text-sky-950 dark:bg-sky-950 dark:text-sky-100'
            }`}>
            <LocateFixed className="h-4 w-4" /> Live conditions
          </button>
          <button type="button" onClick={() => setShowLiveConditions(false)}
            aria-pressed={!isLiveView}
            className={`rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-bold dark:border-slate-700 ${
              isLiveView ? 'bg-white dark:bg-slate-900' : 'bg-slate-200 dark:bg-slate-800'
            }`}>
            Mumbai demo
          </button>
        </nav>
      )}
      {isLiveView && <LiveConditions isOffline={isOffline} />}

      {currentRole === 'fisherman' && !isLiveView && (
        <FishermanView
          decision={decisionResult}
          selectedCell={selectedCell}
          allCells={effectiveGridCells}
          onSelectCell={handleSelectCell}
          currentLang={currentLang}
          onSelectLang={(l) => setCurrentLang(l)}
          onOpenLanguageModal={() => setIsLangModalOpen(true)}
          isOffline={isOffline}
          vessels={INITIAL_VESSELS}
          advisories={advisories.filter((advisory) => advisory.active && advisory.affectedCells.includes(selectedCellId))}
          onOpenCatchModal={() => setIsCatchModalOpen(true)}
          onOpenSosModal={() => setIsSosModalOpen(true)}
          onOpenReasoningModal={() => setIsReasoningModalOpen(true)}
          isPlayingAudio={isPlayingAudio}
          onToggleAudio={handleToggleVoice}
          isInsideDeviceFrame={isDeviceFrameView}
          isSosActive={isSosActive}
        />
      )}

      {currentRole === 'authority' && (
        <AuthorityView
          allCells={effectiveGridCells}
          selectedCell={selectedCell}
          onSelectCell={handleSelectCell}
          advisories={advisories}
          onAddAdvisory={handleAddAdvisory}
          vessels={INITIAL_VESSELS}
          isOffline={isOffline}
          isSosActive={isSosActive}
          isInsideDeviceFrame={isDeviceFrameView}
        />
      )}

      {currentRole === 'researcher' && (
        <Suspense fallback={<p role="status">Loading ocean analytics…</p>}>
          <ResearcherView
            allCells={effectiveGridCells}
            selectedCell={selectedCell}
            onSelectCell={handleSelectCell}
            isInsideDeviceFrame={isDeviceFrameView}
          />
        </Suspense>
      )}

      {currentRole === 'data_fusion' && (
        <DataFusionInspector
          allCells={effectiveGridCells}
          selectedCell={selectedCell}
          onSelectCell={handleSelectCell}
          isInsideDeviceFrame={isDeviceFrameView}
        />
      )}
    </>
  );

  return (
    <div className={isDaylightMode ? 'theme-light' : 'theme-dark dark'}>
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
        {/* Navigation */}
        <Navbar
          currentRole={currentRole}
          onRoleChange={setCurrentRole}
          currentLang={currentLang}
          onOpenLangModal={() => setIsLangModalOpen(true)}
          scenario={scenario}
          showScenarios={!isLiveView}
          onScenarioChange={handleScenarioChange}
          isOffline={isOffline}
          simulateOffline={simulateOffline}
          onToggleOffline={() => setSimulateOffline((value) => !value)}
          isDaylightMode={isDaylightMode}
          onToggleTheme={() => setIsDaylightMode(!isDaylightMode)}
          isDeviceFrameView={isDeviceFrameView}
          onToggleDeviceFrame={() => setIsDeviceFrameView(!isDeviceFrameView)}
          onOpenPitchModal={() => setIsPitchModalOpen(true)}
        />

        <div className="bg-sky-100 dark:bg-sky-950 border-b border-sky-200 dark:border-sky-900 px-4 py-2 text-xs text-sky-950 dark:text-sky-100 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          {isLiveView
            ? <span><strong>Live model forecasts.</strong> Check official marine advisories and charts before sailing.</span>
            : <span><strong>Demo with sample data.</strong> Use official marine forecasts and charts for real voyages. The app cannot send emergency calls or broadcasts.</span>}
        </div>

        {isOffline && (
          <div className="bg-amber-100 dark:bg-amber-950/60 border-b border-amber-300 dark:border-amber-700 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>
                <strong>{simulateOffline ? 'Offline preview' : t.offline_mode_active}.</strong>{' '}
                {isLiveView
                  ? 'Connect to refresh live forecasts.'
                  : 'The demo map shows a bundled coastline. Sample data and voice clips are available.'}
              </span>
            </div>
            {simulateOffline && <button
              onClick={() => setSimulateOffline(false)}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[10px] flex items-center space-x-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>End preview</span>
            </button>}
          </div>
        )}
        {voiceError && <p role="status" className="px-4 py-2 text-xs bg-amber-100 text-amber-950">{voiceError}</p>}

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8">
          {isDeviceFrameView ? (
            <MobileDeviceFrame
              isOffline={isOffline}
              onExitMobileView={() => setIsDeviceFrameView(false)}
              footer={
                <MobileBottomNav
                  currentRole={currentRole}
                  onRoleChange={setCurrentRole}
                  currentLang={currentLang}
                  onOpenLanguageModal={() => setIsLangModalOpen(true)}
                  onPlayVoice={isLiveView ? undefined : handleToggleVoice}
                  isPlayingVoice={isPlayingAudio}
                  isEmbedded={true}
                />
              }
            >
              {renderMainContent()}
            </MobileDeviceFrame>
          ) : (
            renderMainContent()
          )}
        </main>

        {/* Footer */}
        {!isDeviceFrameView && (
          <footer className="hidden lg:block bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-6 px-4 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <span className="font-bold text-sky-600 dark:text-sky-400">SagarMitra | AquaIntel</span>
              <span>•</span>
              <span>Multi-Source Satellite, Radar & Ocean Data Fusion</span>
              <span>•</span>
              <span>Agentic Decision Core (Safety First)</span>
            </div>
            <p className="text-[11px] text-slate-500 italic max-w-xl mx-auto">
              "We will not just tell the fisherman the weather; we will tell him when to go, where to go, and how to get there safely."
            </p>
          </footer>
        )}

        {/* Mobile Bottom Navigation (for real mobile device screens) */}
        {!isDeviceFrameView && (
          <MobileBottomNav
            currentRole={currentRole}
            onRoleChange={setCurrentRole}
            currentLang={currentLang}
            onOpenLanguageModal={() => setIsLangModalOpen(true)}
            onPlayVoice={isLiveView ? undefined : handleToggleVoice}
            isPlayingVoice={isPlayingAudio}
          />
        )}

        {/* Modals */}
        <LanguageModal
          isOpen={isLangModalOpen}
          onClose={() => setIsLangModalOpen(false)}
          currentLang={currentLang}
          onSelectLang={(l) => {
            setCurrentLang(l);
            setIsLangModalOpen(false);
          }}
        />

        <AgenticReasoningModal
          isOpen={isReasoningModalOpen}
          onClose={() => setIsReasoningModalOpen(false)}
          decision={decisionResult}
        />

        <SihPitchModal
          isOpen={isPitchModalOpen}
          onClose={() => setIsPitchModalOpen(false)}
          onSetScenario={handleScenarioChange}
        />

        {isCatchModalOpen && <CatchReportModal
          onClose={() => setIsCatchModalOpen(false)}
          selectedCell={selectedCell}
          reports={catchReports.filter((report) => report.cellId === selectedCell.cellId)}
          onSubmitReport={handleAddCatchReport}
        />}

        <SosModal
          isOpen={isSosModalOpen}
          onClose={() => setIsSosModalOpen(false)}
          isActive={isSosActive}
          onSetActive={setIsSosActive}
        />
      </div>
    </div>
  );
};

export default App;
