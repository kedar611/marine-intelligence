import { useLocale } from '../i18n/LocaleProvider';
import { useEffect, useMemo, useState } from 'react';
import { INITIAL_ADVISORIES, INITIAL_CATCH_REPORTS, INITIAL_VESSELS } from '../data/mockOceanGrid';
import { AgenticMarineCore } from '../services/agenticCore';
import { readLocal, writeLocal } from '../services/localStorage';
import { useSharedAdvisories } from '../services/useSharedAdvisories';
import { cellsForScenario, SCENARIOS } from '../services/marineScenarios';
import { AdvisoryPlayback, AUDIO_ERROR } from '../services/voiceService';
import type { CatchReport, LanguageCode, SystemScenario } from '../types/marine';
import { AgenticReasoningModal } from './AgenticReasoningModal';
import { CatchReportModal } from './CatchReportModal';
import { FishermanView } from './FishermanView';
import { SihPitchModal } from './SihPitchModal';
import { SosModal } from './SosModal';

export default function FishermanDemo({ language, isOffline, compact, focusMap }: {
  language: LanguageCode; isOffline: boolean; compact: boolean; focusMap: boolean;
}) {
  const { tr } = useLocale();
  const [scenario, setScenario] = useState<SystemScenario>('normal');
  const [cellId, setCellId] = useState('B2');
  const [modal, setModal] = useState<'reasoning' | 'catch' | 'sos' | 'pitch' | null>(null);
  const [sosActive, setSosActive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const shared = useSharedAdvisories(!isOffline);
  const [reports, setReports] = useState(() => readLocal<CatchReport[]>('catch-reports', INITIAL_CATCH_REPORTS,
    (value): value is CatchReport[] => Array.isArray(value) && value.every((item) =>
      item && typeof item.id === 'string' && typeof item.species === 'string' && typeof item.catchWeightKg === 'number')));
  const cells = useMemo(() => cellsForScenario(scenario), [scenario]);
  const selectedCell = cells.find((cell) => cell.cellId === cellId) ?? cells[0];
  const decision = useMemo(() => AgenticMarineCore.executeAgenticPipeline(selectedCell, scenario, tr), [selectedCell, scenario, tr]);

  useEffect(() => {
    setPlaying(false);
    setAudioError(false);
    return () => AdvisoryPlayback.stop();
  }, [language, decision]);

  function selectScenario(next: SystemScenario) {
    setScenario(next);
    setCellId(next === 'restricted_zone_surge' ? 'B1' : 'B2');
  }

  function listen() {
    if (playing) {
      AdvisoryPlayback.stop();
      setPlaying(false);
      return;
    }
    setAudioError(false);
    setPlaying(true);
    AdvisoryPlayback.play(language, decision.verdictBadge, (played) => {
      setPlaying(false);
      setAudioError(!played);
    });
  }

  function saveReport(report: CatchReport) {
    const next = [report, ...reports];
    if (!writeLocal('catch-reports', next)) return false;
    setReports(next);
    return true;
  }

  return (
    <section aria-label={tr("Mumbai simulator")} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
        <p className="mr-auto"><strong>{tr("Mumbai simulator.")}</strong> {tr("Grid readings, routes and vessel tracks are sample data.")}</p>
        <select aria-label={tr("Demo scenario")} value={scenario} onChange={(event) => selectScenario(event.target.value as SystemScenario)}
          className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-slate-900 dark:border-amber-700 dark:bg-slate-900 dark:text-white">
          {SCENARIOS.map(([value, label]) => <option key={value} value={value}>{tr(label)}</option>)}
        </select>
        <button type="button" onClick={() => setModal('pitch')} className="rounded-lg border border-amber-300 px-2.5 py-1.5 font-semibold dark:border-amber-700">{tr("Judge pitch")}</button>
      </div>
      {audioError && <p className="text-sm" role="status">{tr(AUDIO_ERROR)}</p>}
      <FishermanView decision={decision} selectedCell={selectedCell} allCells={cells}
        onSelectCell={(cell) => setCellId(cell.cellId)} currentLang={language} isOffline={isOffline}
        vessels={INITIAL_VESSELS} advisories={[...shared.entries, ...INITIAL_ADVISORIES].filter((item) => item.active && item.affectedCells.includes(cellId))}
        onOpenCatchModal={() => setModal('catch')} onOpenSosModal={() => setModal('sos')}
        onOpenReasoningModal={() => setModal('reasoning')} isPlayingAudio={playing} onToggleAudio={listen}
        isInsideDeviceFrame={compact} isSosActive={sosActive} focusMap={focusMap} />
      <AgenticReasoningModal isOpen={modal === 'reasoning'} onClose={() => setModal(null)} decision={decision} />
      <SihPitchModal isOpen={modal === 'pitch'} onClose={() => setModal(null)} onSetScenario={selectScenario} />
      <SosModal isOpen={modal === 'sos'} onClose={() => setModal(null)} isActive={sosActive} onSetActive={setSosActive} />
      {modal === 'catch' && <CatchReportModal onClose={() => setModal(null)} selectedCell={selectedCell}
        reports={reports.filter((report) => report.cellId === cellId)} onSubmitReport={saveReport} />}
    </section>
  );
}
