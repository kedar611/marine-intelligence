import { useLocale } from '../i18n/LocaleProvider';
import React, { useState } from 'react';
import { OceanGridCell } from '../types/marine';
import {
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ZAxis
} from 'recharts';
import {
  BarChart3,
  Download,
  TrendingUp,
  Fish
} from 'lucide-react';

interface ResearcherViewProps {
  allCells: OceanGridCell[];
  selectedCell: OceanGridCell;
  onSelectCell: (cell: OceanGridCell) => void;
  isInsideDeviceFrame?: boolean;
}

export const ResearcherView: React.FC<ResearcherViewProps> = ({
  allCells,
  selectedCell,
  onSelectCell,
  isInsideDeviceFrame = false,
}) => {
  const { tr, locale } = useLocale();
  const dateLabel = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const tick = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const [minChlorophyll, setMinChlorophyll] = useState("");
  const [minSst, setMinSst] = useState("");
  const [maxSst, setMaxSst] = useState("");
  const invalidRange = Boolean(minSst && maxSst && Number(minSst) > Number(maxSst));
  const queryResults = invalidRange ? [] : allCells.filter((cell) =>
    (!minChlorophyll || cell.chlorophyll >= Number(minChlorophyll)) &&
    (!minSst || cell.sst >= Number(minSst)) &&
    (!maxSst || cell.sst <= Number(maxSst))
  );

  // Time series mock data for selected cell
  const timeSeriesData = [
    { day: dateLabel.format(Date.UTC(2026, 7, 25)), chl: +(selectedCell.chlorophyll * 0.8).toFixed(1), sst: 28.9, wave: 1.4, catchKg: 52 },
    { day: dateLabel.format(Date.UTC(2026, 7, 26)), chl: +(selectedCell.chlorophyll * 0.85).toFixed(1), sst: 28.8, wave: 1.3, catchKg: 58 },
    { day: dateLabel.format(Date.UTC(2026, 7, 27)), chl: +(selectedCell.chlorophyll * 0.95).toFixed(1), sst: 28.7, wave: 1.2, catchKg: 64 },
    { day: dateLabel.format(Date.UTC(2026, 7, 28)), chl: +(selectedCell.chlorophyll * 1.05).toFixed(1), sst: 28.6, wave: 1.0, catchKg: 70 },
    { day: dateLabel.format(Date.UTC(2026, 7, 29)), chl: +(selectedCell.chlorophyll * 1.1).toFixed(1), sst: 28.7, wave: 0.9, catchKg: 78 },
    { day: dateLabel.format(Date.UTC(2026, 7, 30)), chl: +(selectedCell.chlorophyll * 1.0).toFixed(1), sst: 28.7, wave: 1.1, catchKg: selectedCell.historicalCatch },
    { day: dateLabel.format(Date.UTC(2026, 7, 31)), chl: selectedCell.chlorophyll, sst: selectedCell.sst, wave: selectedCell.waveHeight, catchKg: selectedCell.historicalCatch },
  ];

  // Scatter data across all cells (Chlorophyll vs SST vs Catch)
  const scatterData = queryResults.map((c) => ({
    name: tr("Cell {0}", c.cellId),
    sst: c.sst,
    chlorophyll: c.chlorophyll,
    catchKg: c.historicalCatch,
    cellId: c.cellId,
  }));

  const handleExportCSV = () => {
    const headers = 'DataSource,CellId,Latitude,Longitude,Chlorophyll,SST,WindSpeed,WaveHeight,CurrentSpeed,Pressure,Tide,HistoricalCatch\n';
    const rows = queryResults
      .map(
        (c) =>
          `Sample,${c.cellId},${c.lat},${c.lon},${c.chlorophyll},${c.sst},${c.windSpeed},${c.waveHeight},${c.currentSpeed},${c.pressure},${c.tide},${c.historicalCatch}`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sagarmitra_sample_${Date.now()}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const chartGridCols = isInsideDeviceFrame ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2';

  return (
    <div className="space-y-4">
      {/* Top Banner: Research Studio */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex min-w-0 max-w-full items-center space-x-3">
          <div className="p-2.5 bg-purple-100 dark:bg-purple-950/60 rounded-2xl text-purple-700 dark:text-purple-400 flex-shrink-0">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 uppercase tracking-wider">{tr("Ocean Analytics & Research")}</span>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 break-words">{tr("Marine Bio-Thermal Studio")}</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{tr("Multi-variable correlations (Chlorophyll, SST, Currents, Catch)")}</p>
          </div>
        </div>

        <button
          onClick={handleExportCSV}
          disabled={queryResults.length === 0}
          className="touch-target w-full sm:w-auto flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-2xl shadow-sm transition-all flex-shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{tr("Export matching cells")}</span>
        </button>
      </div>

      <section aria-labelledby="research-filters" className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-sm space-y-3">
        <h2 id="research-filters" className="text-sm font-bold">{tr("Filter sample grid cells")}</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { label: tr("Min chlorophyll (mg/m³)"), value: minChlorophyll, setValue: setMinChlorophyll },
            { label: tr("Min SST (°C)"), value: minSst, setValue: setMinSst },
            { label: tr("Max SST (°C)"), value: maxSst, setValue: setMaxSst },
          ].map(({ label, value, setValue }) => (
            <label key={label} className="min-w-0 space-y-1 text-xs font-semibold">
              <span>{label}</span>
              <input type="number" step="any" value={value} onChange={(event) => setValue(event.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2" />
            </label>
          ))}
        </div>
        <p role="status" className="text-xs font-medium">
          {invalidRange ? tr("Minimum SST must be below or equal to maximum SST.") : queryResults.length + " matching cells"}
        </p>
        <div className="flex flex-wrap gap-2">
          {queryResults.map((cell) => (
            <button key={cell.cellId} onClick={() => onSelectCell(cell)} aria-pressed={selectedCell.cellId === cell.cellId}
              className="touch-target rounded-lg border border-purple-300 px-2.5 py-1 text-xs font-bold aria-pressed:bg-purple-700 aria-pressed:text-white">{tr("Cell {0}", cell.cellId)}</button>
          ))}
        </div>
      </section>

      {/* 2. SCIENTIFIC CHARTS: SCATTER & TIME-SERIES */}
      <div className={`grid ${chartGridCols} gap-4`}>
        {/* Chlorophyll vs SST Scatter Plot */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-sm min-w-0 space-y-2">
          <div className="flex flex-wrap justify-between items-start gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                <Fish className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{tr("Chlorophyll-a vs SST Scatter Plot")}</span>
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{tr("Identifies prime bio-thermal front clusters across cells")}</p>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800 flex-shrink-0">{tr("Bio-Thermal")}</span>
          </div>

          <div className="h-56 w-full min-w-0 pt-2">
            {queryResults.length ? <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 15, bottom: 25, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                <XAxis
                  type="number"
                  dataKey="sst"
                  name="SST"
                  unit="°C"
                  domain={[27, 30.5]}
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  label={{ value: 'SST (°C)', position: 'insideBottom', offset: -15, fill: '#64748b', fontSize: 10, fontWeight: 700 }}
                />
                <YAxis
                  type="number"
                  dataKey="chlorophyll"
                  name={tr("Chlorophyll")}
                  unit="mg/m³"
                  domain={[0.5, 3.5]}
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  label={{ value: 'Chl (mg/m³)', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 10, fontWeight: 700 }}
                />
                <ZAxis type="number" dataKey="catchKg" range={[80, 260]} name={tr("Catch")} unit="kg" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ payload }) => {
                    if (!payload || payload.length === 0) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="p-2 bg-slate-900 text-white text-[10px] rounded-xl shadow-lg border border-slate-700 space-y-0.5">
                        <div className="font-bold text-emerald-400">{d.name}</div>
                        <div>{tr("SST: {0}°C", d.sst)}</div>
                        <div>{tr("Chlorophyll: {0} mg/m³", d.chlorophyll)}</div>
                        <div>{tr("Catch: {0} kg", d.catchKg)}</div>
                      </div>
                    );
                  }}
                />
                <Scatter name={tr("Ocean Grid Cells")} data={scatterData} fill="#10b981" />
              </ScatterChart>
            </ResponsiveContainer> : <p className="pt-6 text-center text-sm">{tr("No matching cells to plot.")}</p>}
          </div>
        </div>

        {/* Multi-Day Temporal Evolution */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-sm min-w-0 space-y-2">
          <div className="flex flex-wrap justify-between items-start gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                <TrendingUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>{tr("Multi-Day Temporal Evolution (Cell {0})", selectedCell.cellId)}</span>
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{tr("Illustrative chlorophyll, catch and wave history for the selected cell")}</p>
            </div>
            <select
              value={selectedCell.cellId}
              onChange={(e) => {
                const c = allCells.find((cell) => cell.cellId === e.target.value);
                if (c) onSelectCell(c);
              }}
              className="px-2 py-0.5 bg-slate-100 dark:bg-slate-900 text-sky-700 dark:text-sky-300 rounded-xl text-[10px] font-bold border border-slate-300 dark:border-slate-700 focus:outline-none cursor-pointer flex-shrink-0"
            >
              {allCells.map((c) => (
                <option key={c.cellId} value={c.cellId}>{tr("Cell {0}", c.cellId)}</option>
              ))}
            </select>
          </div>

          <div className="h-56 w-full min-w-0 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeSeriesData} margin={{ top: 10, right: 15, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={10} tickLine={false} />
                <YAxis yAxisId="left" tickFormatter={(value) => tick.format(value)} stroke="#10b981" fontSize={10} tickLine={false} />
                <YAxis yAxisId="right" tickFormatter={(value) => tick.format(value)} orientation="right" stroke="#f59e0b" fontSize={10} tickLine={false} />
                <Tooltip
                  content={({ payload, label }) => {
                    if (!payload || payload.length === 0) return null;
                    return (
                      <div className="p-2 bg-slate-900 text-white text-[10px] rounded-xl shadow-lg border border-slate-700 space-y-0.5">
                        <div className="font-bold text-sky-400">{label}</div>
                        <div className="text-emerald-400">{tr("Chlorophyll: {0} mg/m³", payload[0]?.value)}</div>
                        <div className="text-amber-400">{tr("Catch: {0} kg", payload[1]?.value)}</div>
                        <div className="text-sky-400">{tr("Wave: {0} m", payload[2]?.value)}</div>
                      </div>
                    );
                  }}
                />
                <Line yAxisId="left" type="monotone" dataKey="chl" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} name={tr("Chlorophyll")} />
                <Line yAxisId="right" type="monotone" dataKey="catchKg" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} name={tr("Catch (kg)")} />
                <Line yAxisId="left" type="monotone" dataKey="wave" stroke="#0ea5e9" strokeWidth={1.5} strokeDasharray="4 4" dot={{ r: 2 }} name={tr("Wave (m)")} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs pt-1">
            <span className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>{tr("Chlorophyll")}</span>
            </span>
            <span className="flex items-center space-x-1 text-amber-600 dark:text-amber-400 font-bold">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              <span>{tr("Catch (kg)")}</span>
            </span>
            <span className="flex items-center space-x-1 text-sky-600 dark:text-sky-400 font-bold">
              <span className="w-2 h-0.5 bg-sky-500"></span>
              <span>{tr("Wave (m)")}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
