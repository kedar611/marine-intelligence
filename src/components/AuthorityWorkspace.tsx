import { useEffect, useMemo, useState } from 'react';
import { Info, Volume2, VolumeX } from 'lucide-react';
import { INITIAL_ADVISORIES, INITIAL_OCEAN_GRID, INITIAL_VESSELS } from '../data/mockOceanGrid';
import { AgenticMarineCore } from '../services/agenticCore';
import { readLocal, writeLocal } from '../services/localStorage';
import { AdvisoryPlayback } from '../services/voiceService';
import { AppRole, AuthorityAdvisory, LanguageCode, SystemScenario } from '../types/marine';
import { AuthorityView } from './AuthorityView';
import { DataFusionInspector } from './DataFusionInspector';
import { ResearcherView } from './ResearcherView';

interface WorkspaceProps {
  role: Exclude<AppRole, 'fisherman'>;
  language: LanguageCode;
  isOffline: boolean;
  onSessionExpired: () => void;
}

export default function AuthorityWorkspace({ role, language, isOffline, onSessionExpired }: WorkspaceProps) {
  const [scenario, setScenario] = useState<SystemScenario>('normal');
  const [selectedId, setSelectedId] = useState('B2');
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [advisories, setAdvisories] = useState(() => readLocal<AuthorityAdvisory[]>('advisories', INITIAL_ADVISORIES,
    (value): value is AuthorityAdvisory[] => Array.isArray(value) && value.every((item) =>
      item && typeof item.id === 'string' && typeof item.title === 'string' && Array.isArray(item.affectedCells))));

  const allCells = useMemo(() => INITIAL_OCEAN_GRID.map((cell) => {
    if (scenario === 'high_pfz_rough_sea' && cell.cellId === 'B2') {
      return { ...cell, chlorophyll: 3.1, waveHeight: 2.8, windSpeed: 38, pressure: 1002 };
    }
    if (scenario === 'cyclone_alert') {
      return { ...cell, waveHeight: Number((cell.waveHeight + 1.8).toFixed(1)), windSpeed: cell.windSpeed + 20,
        pressure: 996, rainfall: cell.rainfall + 25 };
    }
    if (scenario === 'restricted_zone_surge' && cell.cellId === 'B1') {
      return { ...cell, restrictedZone: true, restrictedZoneName: 'Restricted exercise perimeter' };
    }
    return cell;
  }), [scenario]);
  const selectedCell = allCells.find(({ cellId }) => cellId === selectedId) ?? allCells[0];

  useEffect(() => {
    setPlaying(false);
    setAudioError('');
    return () => AdvisoryPlayback.stop();
  }, [language, role, selectedCell]);

  function playVoice() {
    if (playing) {
      AdvisoryPlayback.stop();
      setPlaying(false);
      return;
    }
    setAudioError('');
    setPlaying(true);
    const decision = AgenticMarineCore.executeAgenticPipeline(selectedCell, scenario);
    AdvisoryPlayback.play(language, decision.verdictBadge, (played) => {
      setPlaying(false);
      if (!played) setAudioError('Install a voice for the selected language in your device’s speech settings.');
    });
  }

  async function addAdvisory(advisory: AuthorityAdvisory) {
    try {
      const response = await fetch('/api/authority', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save-demo-advisory' }),
      });
      if (response.status === 401) onSessionExpired();
      if (!response.ok) return false;
      const next = [advisory, ...advisories];
      if (!writeLocal('advisories', next)) return false;
      setAdvisories(next);
      return true;
    } catch {
      return false;
    }
  }

  const cellProps = { allCells, selectedCell, onSelectCell: ({ cellId }: { cellId: string }) => setSelectedId(cellId) };
  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100">
        <div className="flex flex-wrap items-center gap-2">
          <Info className="h-4 w-4 shrink-0" />
          <p className="mr-auto">Authority exercise workspace. The grid, vessel tracks and analytics use sample data.</p>
          {role === 'authority' && (
            <>
              <select aria-label="Exercise scenario" value={scenario} onChange={(event) => {
                const next = event.target.value as SystemScenario;
                setScenario(next);
                setSelectedId(next === 'restricted_zone_surge' ? 'B1' : 'B2');
              }} className="rounded-lg border bg-white px-2.5 py-1.5 dark:border-sky-800 dark:bg-slate-900">
                <option value="normal">Normal conditions</option>
                <option value="high_pfz_rough_sea">Rough seas</option>
                <option value="cyclone_alert">Cyclone exercise</option>
                <option value="restricted_zone_surge">Restricted zone</option>
              </select>
              <button type="button" onClick={playVoice} className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400 px-2.5 py-1.5 font-semibold">
                {playing ? <><VolumeX className="h-4 w-4" /> Stop voice</> : <><Volume2 className="h-4 w-4" /> Listen to exercise</>}
              </button>
            </>
          )}
        </div>
        {audioError && <p role="status" className="text-xs">{audioError}</p>}
      </div>
      {role === 'authority' && <AuthorityView {...cellProps} advisories={advisories} onAddAdvisory={addAdvisory}
        vessels={INITIAL_VESSELS} isOffline={isOffline} isSosActive={false} />}
      {role === 'researcher' && <ResearcherView {...cellProps} />}
      {role === 'data_fusion' && <DataFusionInspector {...cellProps} />}
    </div>
  );
}
