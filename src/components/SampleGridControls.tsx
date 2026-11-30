import { Route } from 'lucide-react';
import { useLocale } from '../i18n/LocaleProvider';
import type { OceanGridCell, OptimizedRoute } from '../types/marine';

export interface SampleRoute {
  path: OptimizedRoute | null;
  caution: boolean;
  rationale: string;
}

export function GridCellPicker({ cells, selected, onSelect }: {
  cells: OceanGridCell[]; selected?: string; onSelect: (cell: OceanGridCell) => void;
}) {
  const { tr } = useLocale();
  return (
    <div role="group" aria-label={tr("Grid cell")} className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
      <span className="col-span-4 text-xs font-bold">{tr("Sample marine grid")}</span>
      {[...cells].sort((a, b) => a.cellId.localeCompare(b.cellId)).map((cell) => (
        <button key={cell.cellId} type="button" onClick={() => onSelect(cell)}
          aria-pressed={selected === cell.cellId} aria-label={tr("Cell {0}", cell.cellId)}
          className="touch-target min-w-9 rounded-lg border border-slate-300 px-2 py-1 text-xs font-extrabold aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:text-white dark:border-slate-700">
          {cell.cellId}
        </button>
      ))}
    </div>
  );
}

export function SampleRouteStatus({ cellId, route }: { cellId: string; route: SampleRoute }) {
  const { tr } = useLocale();
  const { path, caution, rationale } = route;
  return (
    <div role="status" className={`flex items-start gap-2 border-t px-3 py-2.5 text-xs ${
      path && !caution
        ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100'
        : 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100'
    }`}>
      <Route className="h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-bold">{path?.name ?? tr("No sample route to Cell {0}", cellId)}</p>
        {path
          ? <p>{tr("{0} km · {1} min outbound", path.distanceKm, path.estimatedTimeMinutes)}{caution && <> · {tr("Caution")}</>}</p>
          : <p className="mt-0.5">{rationale}</p>}
      </div>
    </div>
  );
}
