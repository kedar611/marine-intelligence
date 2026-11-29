import React, { useState } from 'react';
import { OceanGridCell } from '../types/marine';
import { DataFusionService } from '../services/dataFusionService';
import {
  Database,
  Sparkles,
  Compass,
  Fish,
  Thermometer,
  Wind,
  CloudRain,
  Gauge,
  Waves,
  Ship,
  ShieldAlert,
  Scale,
} from 'lucide-react';

interface DataFusionInspectorProps {
  allCells: OceanGridCell[];
  selectedCell: OceanGridCell;
  onSelectCell: (cell: OceanGridCell) => void;
  isInsideDeviceFrame?: boolean;
}

export const DataFusionInspector: React.FC<DataFusionInspectorProps> = ({
  allCells,
  selectedCell,
  onSelectCell,
  isInsideDeviceFrame = false,
}) => {
  const [activeTab, setActiveTab] = useState<'cell_focus' | 'pipeline_steps' | 'raw_sources' | 'vector'>('cell_focus');

  const pipelineSteps = DataFusionService.getFusionPipelineSteps(selectedCell);
  const rawSources = DataFusionService.getRawSourceBreakdown(selectedCell);
  const featureVector = DataFusionService.extractFeatureVector(selectedCell);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex min-w-0 max-w-full items-center space-x-3">
          <div className="p-2.5 bg-teal-100 dark:bg-teal-950/60 rounded-2xl text-teal-700 dark:text-teal-400 flex-shrink-0">
            <Database className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 uppercase tracking-wider">
              Data Fusion Layer
            </span>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
              Grid Cell {selectedCell.cellId} Telemetry
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Sample satellite, radar, buoy and AIS records
            </p>
          </div>
        </div>

        {/* Cell Selector Dropdown */}
        <div className="flex items-center space-x-1.5 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 w-full sm:w-auto justify-between sm:justify-start">
          <span className="text-xs text-slate-600 dark:text-slate-300 font-bold">Cell:</span>
          <select
            aria-label="Grid cell"
            value={selectedCell.cellId}
            onChange={(e) => {
              const c = allCells.find((cell) => cell.cellId === e.target.value);
              if (c) onSelectCell(c);
            }}
            className="bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 font-extrabold border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1 text-xs focus:outline-none cursor-pointer"
          >
            {allCells.map((c) => (
              <option key={c.cellId} value={c.cellId}>
                Cell {c.cellId} {c.cellId === 'B2' ? '★ (SIH Target)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Subtabs Bar (Horizontal Scrollable on Mobile) */}
      <div className="flex items-center space-x-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('cell_focus')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex-shrink-0 ${
            activeTab === 'cell_focus'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          📍 Cell {selectedCell.cellId} Telemetry
        </button>
        <button
          onClick={() => setActiveTab('pipeline_steps')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex-shrink-0 ${
            activeTab === 'pipeline_steps'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          ⚙️ 5 Fusion Jobs
        </button>
        <button
          onClick={() => setActiveTab('raw_sources')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex-shrink-0 ${
            activeTab === 'raw_sources'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          📡 Raw Sources
        </button>
        <button
          onClick={() => setActiveTab('vector')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex-shrink-0 ${
            activeTab === 'vector'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          🔢 12D Vector
        </button>
      </div>

      {/* TAB 1: EXACT GRID CELL B2 INSPECTOR */}
      {activeTab === 'cell_focus' && (
        <div className="space-y-4">
          {/* Telemetry Grid Container */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-pulse"></span>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Cell {selectedCell.cellId} Fused Telemetry Matrix
                </h2>
              </div>
              <span className="text-[10px] font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-800">
                {selectedCell.lastUpdated}
              </span>
            </div>

            {/* Grid of Telemetry Parameters with Spacious Stacked Layout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {/* Coordinates */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Compass className="w-4 h-4 text-sky-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Coordinates</span>
                </div>
                <span className="text-xs text-slate-900 dark:text-white font-mono font-extrabold text-right">
                  {selectedCell.lat.toFixed(2)}°N, {selectedCell.lon.toFixed(2)}°E
                </span>
              </div>

              {/* Chlorophyll-a */}
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Fish className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span className="text-xs text-emerald-900 dark:text-emerald-300 font-bold truncate">Chlorophyll-a</span>
                </div>
                <span className="text-xs text-emerald-700 dark:text-emerald-300 font-mono font-extrabold text-right">
                  {selectedCell.chlorophyll} mg/m³
                </span>
              </div>

              {/* Sea Surface Temp */}
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Thermometer className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span className="text-xs text-amber-900 dark:text-amber-300 font-bold truncate">SST Temperature</span>
                </div>
                <span className="text-xs text-amber-700 dark:text-amber-300 font-mono font-extrabold text-right">
                  {selectedCell.sst}°C
                </span>
              </div>

              {/* Wind Speed & Direction */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Wind className="w-4 h-4 text-sky-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Wind Vector</span>
                </div>
                <span className="text-xs text-slate-900 dark:text-white font-mono font-extrabold text-right">
                  {selectedCell.windSpeed} km/h @ {selectedCell.windDirection}°
                </span>
              </div>

              {/* Wave Height */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Waves className="w-4 h-4 text-sky-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Wave Height</span>
                </div>
                <span className="text-xs text-slate-900 dark:text-white font-mono font-extrabold text-right">
                  {selectedCell.waveHeight} m
                </span>
              </div>

              {/* Barometric Pressure */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Gauge className="w-4 h-4 text-sky-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Atm Pressure</span>
                </div>
                <span className="text-xs text-slate-900 dark:text-white font-mono font-extrabold text-right">
                  {selectedCell.pressure} hPa
                </span>
              </div>

              {/* Rainfall */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <CloudRain className="w-4 h-4 text-sky-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Rainfall</span>
                </div>
                <span className="text-xs text-slate-900 dark:text-white font-mono font-extrabold text-right">
                  {selectedCell.rainfall} mm
                </span>
              </div>

              {/* Ocean Current */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Waves className="w-4 h-4 text-teal-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Current Drift</span>
                </div>
                <span className="text-xs text-slate-900 dark:text-white font-mono font-extrabold text-right">
                  {selectedCell.currentSpeed} m/s ({selectedCell.currentDirection}°)
                </span>
              </div>

              {/* Tide */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Waves className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Tide State</span>
                </div>
                <span className="text-xs text-slate-900 dark:text-white font-mono font-extrabold text-right">
                  {selectedCell.tide} ({selectedCell.tideHeight}m)
                </span>
              </div>

              {/* Shipping Corridor */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <Ship className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Shipping Traffic</span>
                </div>
                <span className="text-xs font-mono font-extrabold text-amber-700 dark:text-amber-400 text-right">
                  {selectedCell.shippingActivity}
                </span>
              </div>

              {/* Naval Restricted Zone */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2 min-w-0">
                  <ShieldAlert className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate">Restricted Zone</span>
                </div>
                <span className={`text-xs font-mono font-extrabold text-right ${selectedCell.restrictedZone ? 'text-red-600' : 'text-emerald-600'}`}>
                  {selectedCell.restrictedZone ? 'RESTRICTED' : 'CLEAR (OPEN)'}
                </span>
              </div>

              {/* Historical Catch */}
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between sm:col-span-2 lg:col-span-1">
                <div className="flex items-center space-x-2 min-w-0">
                  <Scale className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span className="text-xs text-emerald-900 dark:text-emerald-300 font-bold truncate">Catch Benchmark</span>
                </div>
                <span className="text-xs text-emerald-700 dark:text-emerald-300 font-mono font-extrabold text-right">
                  {selectedCell.historicalCatch} kg/trip
                </span>
              </div>
            </div>
          </div>

          {/* SIH Presentation Grounding Card (Clean Full-Width Container) */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-sm space-y-2.5">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-teal-600" />
              <span>SIH System Architecture Grounding</span>
            </h3>

            <blockquote className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border-l-4 border-teal-500 text-xs text-teal-900 dark:text-teal-200 italic leading-relaxed">
              "This walkthrough shows how satellite, weather, ocean, fisheries and vessel observations could be aligned. The records and pipeline steps are illustrative."
            </blockquote>

            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Chlorophyll alone cannot identify fish, and weather alone cannot determine safety. Combining all parameters at the same grid cell empowers our AI models to provide safe and productive fishing routes.
            </p>
          </div>
        </div>
      )}

      {/* TAB 2: 5 PIPELINE JOBS */}
      {activeTab === 'pipeline_steps' && (
        <div className="space-y-3">
          {pipelineSteps.map((step) => (
            <div
              key={step.stepIndex}
              className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-extrabold flex items-center justify-center text-xs flex-shrink-0">
                    J{step.stepIndex}
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{step.title}</h3>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex-shrink-0">
                  {step.status}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{step.description}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <strong className="text-slate-500">Input:</strong> <span className="text-slate-700 dark:text-slate-300">{step.inputSummary}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800">
                  <strong className="text-teal-800 dark:text-teal-400">Output:</strong> <span className="text-teal-900 dark:text-teal-200">{step.outputSummary}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: RAW SOURCES */}
      {activeTab === 'raw_sources' && (
        <div className={`grid ${isInsideDeviceFrame ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'} gap-3`}>
          {rawSources.map((source, idx) => (
            <div key={idx} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xs text-sky-700 dark:text-sky-400 uppercase">{source.sourceName}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {source.qualityFlag}
                </span>
              </div>

              <div className="space-y-1 text-xs">
                {Object.entries(source.rawParams).map(([k, v]) => (
                  <div key={k} className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-700/60 text-[11px]">
                    <span className="text-slate-500">{k}</span>
                    <span className="text-slate-800 dark:text-slate-200 font-mono font-semibold text-right">{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: 12-DIMENSIONAL FEATURE VECTOR */}
      {activeTab === 'vector' && (
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-sm space-y-3.5">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">Normalized Feature Vector (Cell {featureVector.cellId})</h3>
              <p className="text-[11px] text-slate-500">Fed directly into Safety & PFZ Decision Models</p>
            </div>
            <span className="text-[10px] font-mono font-extrabold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950 px-2.5 py-1 rounded-full border border-teal-200 dark:border-teal-800">
              12x1 Vector
            </span>
          </div>

          <div className="space-y-2 pt-1">
            {featureVector.labels.map((label, i) => (
              <div key={i} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-[200px]">{label}</span>
                  <span className="text-teal-700 dark:text-teal-400 font-mono font-bold text-right">
                    Raw: {featureVector.vector[i]} | Norm: {featureVector.normalizedVector[i].toFixed(2)}
                  </span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-900 h-1.5 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700">
                  <div
                    className="h-full bg-teal-600 dark:bg-teal-400 rounded-full"
                    style={{ width: `${Math.min(100, featureVector.normalizedVector[i] * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
