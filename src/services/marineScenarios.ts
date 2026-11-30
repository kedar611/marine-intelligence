import { INITIAL_OCEAN_GRID } from '../data/mockOceanGrid';
import type { SystemScenario } from '../types/marine';

export const SCENARIOS: Array<[SystemScenario, string]> = [
  ['normal', 'Normal conditions'],
  ['high_pfz_rough_sea', 'Rough seas'],
  ['cyclone_alert', 'Cyclone exercise'],
  ['restricted_zone_surge', 'Restricted zone'],
];

export function cellsForScenario(scenario: SystemScenario) {
  return INITIAL_OCEAN_GRID.map((cell) => {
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
  });
}
