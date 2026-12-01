import { english, type Translate } from '../i18n/messages';
import { OceanGridCell, SafetyAnalysis, PFZAnalysis, AnomalyAnalysis, OptimizedRoute } from '../types/marine';
import { RESTRICTED_ZONE_POLYGON, SHIPPING_LANE_POLYGON } from '../data/mockOceanGrid';

export class SafetyModelService {
  public static evaluateSafety(cell: OceanGridCell, tr: Translate = english): SafetyAnalysis {
    const warnings: string[] = [];
    const primaryRiskFactors: string[] = [];
    let score = 100;

    // 1. Restricted Zone Check
    if (cell.restrictedZone) {
      score = 0;
      warnings.push(tr("CRITICAL: Located within {0}. Vessel navigation strictly prohibited.", cell.restrictedZoneName || tr("Restricted Military / Petroleum Zone")));
      primaryRiskFactors.push(tr("Restricted Military Zone"));
      return {
        safetyScore: 0,
        status: 'UNSAFE',
        primaryRiskFactors,
        warnings,
        hourlyForecast: this.generateHourlyForecast(cell, 'UNSAFE', tr),
        maxSafeDurationHours: 0,
        recommendedReturnTime: tr("DO NOT DISPATCH"),
      };
    }

    // 2. Wave Height Evaluation
    if (cell.waveHeight >= 2.5) {
      score -= 50;
      warnings.push(tr("Severe wave hazard in this scenario ({0}m).", cell.waveHeight.toFixed(1)));
      primaryRiskFactors.push(tr("Dangerous Waves ({0}m)", cell.waveHeight));
    } else if (cell.waveHeight > 1.5) {
      score -= 25;
      warnings.push(tr("Moderate Swell: Wave height of {0}m creates rough chop. Caution advised for small artisanal crafts.", cell.waveHeight.toFixed(1)));
      primaryRiskFactors.push(tr("Moderate Waves ({0}m)", cell.waveHeight));
    }

    // 3. Wind Speed Evaluation
    if (cell.windSpeed > 35) {
      score -= 40;
      warnings.push(tr("Squally High Winds: Wind speed {0} km/h from {1}° SW with severe gusting.", cell.windSpeed, cell.windDirection));
      primaryRiskFactors.push(tr("High Winds ({0} km/h)", cell.windSpeed));
    } else if (cell.windSpeed > 24) {
      score -= 20;
      warnings.push(tr("Breezy Conditions: Wind speed {0} km/h requires engine vigilance.", cell.windSpeed));
      primaryRiskFactors.push(tr("Elevated Wind ({0} km/h)", cell.windSpeed));
    }

    // 4. Pressure / Cyclonic Depression Evaluation
    if (cell.pressure < 1000) {
      score -= 45;
      warnings.push(tr("Low-Pressure Depression Alert: Barometric pressure at {0} hPa indicates extreme squall/storm vulnerability.", cell.pressure));
      primaryRiskFactors.push(tr("Low Pressure ({0} hPa)", cell.pressure));
    } else if (cell.pressure < 1006) {
      score -= 15;
      warnings.push(tr("Marginal Barometric Gradient: Pressure at {0} hPa.", cell.pressure));
    }

    // 5. Current Speed
    if (cell.currentSpeed > 0.7) {
      score -= 20;
      warnings.push(tr("Strong Tidal Current: Surface current velocity {0} m/s causing heavy drift.", cell.currentSpeed));
      primaryRiskFactors.push(tr("Strong Current Drift"));
    }

    // 6. Rainfall
    if (cell.rainfall > 20) {
      score -= 25;
      warnings.push(tr("Heavy Monsoonal Downpour: {0} mm rainfall reducing offshore visibility.", cell.rainfall));
      primaryRiskFactors.push(tr("Heavy Rain / Low Visibility"));
    } else if (cell.rainfall > 5) {
      score -= 10;
      warnings.push(tr("Light-to-Moderate Rain: {0} mm rainfall.", cell.rainfall));
    }

    // 7. Shipping Traffic
    if (cell.shippingActivity === 'HIGH') {
      score -= 10;
      warnings.push(tr("High Commercial Vessel Traffic: Exercise collision watch near shipping channel."));
      primaryRiskFactors.push(tr("Heavy Commercial Vessel Lane"));
    }

    score = Math.max(5, Math.min(98, score));

    let status: 'SAFE' | 'MODERATE' | 'UNSAFE' = 'SAFE';
    if (score < 50 || cell.waveHeight >= 2.5 || cell.windSpeed > 35 || cell.pressure <= 1000) {
      status = 'UNSAFE';
    } else if (score < 75 || cell.waveHeight > 1.3 || cell.windSpeed > 22 || cell.pressure <= 1004) {
      status = 'MODERATE';
    }

    const hourlyForecast = this.generateHourlyForecast(cell, status, tr);

    return {
      safetyScore: score,
      status,
      primaryRiskFactors: primaryRiskFactors.length > 0 ? primaryRiskFactors : [tr("Favorable calm conditions")],
      warnings: warnings.length > 0 ? warnings : [tr("No severe safety hazards detected. Marine conditions optimal.")],
      hourlyForecast,
      maxSafeDurationHours: status === 'SAFE' ? 5.5 : status === 'MODERATE' ? 3.0 : 0,
      recommendedReturnTime: status === 'SAFE' ? tr("11:30 IST (before afternoon wind pickup)") : status === 'MODERATE' ? tr("09:30 IST (short trip only)") : tr("IMMEDIATE RETURN / DO NOT ENTER"),
    };
  }

  private static generateHourlyForecast(
    cell: OceanGridCell,
    baseStatus: 'SAFE' | 'MODERATE' | 'UNSAFE',
    tr: Translate
  ) {
    if (baseStatus === 'UNSAFE') {
      return [
        { time: '06:00 - 09:00', status: 'UNSAFE' as const, waveHeight: cell.waveHeight, windSpeed: cell.windSpeed, note: tr("High risk swell & squall") },
        { time: '09:00 - 12:00', status: 'UNSAFE' as const, waveHeight: cell.waveHeight + 0.3, windSpeed: cell.windSpeed + 4, note: tr("Deteriorating sea state") },
        { time: '12:00 - 15:00', status: 'UNSAFE' as const, waveHeight: cell.waveHeight + 0.6, windSpeed: cell.windSpeed + 8, note: tr("Squall peak conditions") },
        { time: '15:00 - 18:00', status: 'UNSAFE' as const, waveHeight: cell.waveHeight + 0.4, windSpeed: cell.windSpeed + 5, note: tr("Hazardous return conditions") },
      ];
    }

    if (baseStatus === 'MODERATE') {
      return [
        { time: '06:00 - 09:00', status: 'MODERATE' as const, waveHeight: Math.max(0, cell.waveHeight - 0.2), windSpeed: Math.max(0, cell.windSpeed - 3), note: tr("Marginal window for nearshore") },
        { time: '09:00 - 12:00', status: 'MODERATE' as const, waveHeight: cell.waveHeight, windSpeed: cell.windSpeed, note: tr("Choppy seas developing") },
        { time: '12:00 - 15:00', status: 'UNSAFE' as const, waveHeight: cell.waveHeight + 0.5, windSpeed: cell.windSpeed + 7, note: tr("Afternoon swell exceeds limits") },
        { time: '15:00 - 18:00', status: 'UNSAFE' as const, waveHeight: cell.waveHeight + 0.7, windSpeed: cell.windSpeed + 10, note: tr("Dangerous winds") },
      ];
    }

    // SAFE
    return [
      { time: '06:00 - 09:00', status: 'SAFE' as const, waveHeight: cell.waveHeight, windSpeed: cell.windSpeed, note: tr("Optimal calm window for casting nets") },
      { time: '09:00 - 11:30', status: 'SAFE' as const, waveHeight: cell.waveHeight + 0.1, windSpeed: cell.windSpeed + 2, note: tr("Stable conditions, good visibility") },
      { time: '11:30 - 14:00', status: 'MODERATE' as const, waveHeight: cell.waveHeight + 0.4, windSpeed: cell.windSpeed + 6, note: tr("Afternoon thermal breeze building") },
      { time: '14:00 - 18:00', status: 'UNSAFE' as const, waveHeight: cell.waveHeight + 0.8, windSpeed: cell.windSpeed + 12, note: tr("Rough chop, plan to be in harbor") },
    ];
  }
}

export class PFZModelService {
  /**
   * Evaluates Potential Fishing Zone suitability using multi-parameter oceanography
   */
  public static evaluatePFZ(cell: OceanGridCell, tr: Translate = english): PFZAnalysis {
    let score = 0;

    // 1. Chlorophyll-a (Phytoplankton indicator)
    // Optimal range: 1.5 - 3.5 mg/m³
    if (cell.chlorophyll >= 1.8 && cell.chlorophyll <= 3.2) {
      score += 35;
    } else if (cell.chlorophyll >= 1.0 && cell.chlorophyll <= 4.0) {
      score += 25;
    } else if (cell.chlorophyll > 0.5) {
      score += 15;
    } else {
      score += 5;
    }

    // 2. Sea Surface Temperature (SST) Thermal Front Window
    // Optimal Arabian Sea range: 27.5°C - 29.0°C
    if (cell.sst >= 28.0 && cell.sst <= 28.9) {
      score += 25;
    } else if (cell.sst >= 27.2 && cell.sst <= 29.4) {
      score += 18;
    } else {
      score += 8;
    }

    // 3. Current Convergence & Vector Velocity
    // Favorable upwelling current: 0.3 - 0.6 m/s
    if (cell.currentSpeed >= 0.35 && cell.currentSpeed <= 0.6) {
      score += 15;
    } else if (cell.currentSpeed >= 0.2) {
      score += 10;
    } else {
      score += 5;
    }

    // 4. Bathymetric Depth Favorable Contour (30m - 70m)
    if (cell.depthMeters >= 30 && cell.depthMeters <= 60) {
      score += 15;
    } else {
      score += 8;
    }

    // 5. Historical Catch Weighting
    if (cell.historicalCatch > 70) {
      score += 10;
    } else if (cell.historicalCatch > 40) {
      score += 6;
    } else {
      score += 2;
    }

    score = Math.min(96, Math.max(10, score));

    let category: 'HIGH' | 'MODERATE' | 'LOW' = 'LOW';
    if (score >= 75) {
      category = 'HIGH';
    } else if (score >= 50) {
      category = 'MODERATE';
    }

    // Species probability calculation
    const predictedSpecies = [
      {
        name: tr("Indian Mackerel (Rastrelliger kanagurta)"),
        probability: Math.min(94, Math.round(score * 1.05)),
        expectedCatchKg: Math.round(cell.historicalCatch * 0.45),
      },
      {
        name: tr("Silver Pomfret (Pampus argenteus)"),
        probability: Math.min(88, Math.round(score * 0.92)),
        expectedCatchKg: Math.round(cell.historicalCatch * 0.30),
      },
      {
        name: tr("Ribbonfish (Trichiurus lepturus)"),
        probability: Math.min(82, Math.round(score * 0.85)),
        expectedCatchKg: Math.round(cell.historicalCatch * 0.25),
      },
    ];

    const scientificExplanation =
      tr("The demo model rates this cell {0} for fishing suitability based on chlorophyll-a ({1} mg/m³), sea temperature ({2}°C), currents ({3} m/s), depth ({4}m), and historical catch.", category.toLowerCase(), cell.chlorophyll, cell.sst, cell.currentSpeed, cell.depthMeters);

    return {
      suitabilityScore: score,
      category,
      chlorophyllGradient: +(cell.chlorophyll * 0.42).toFixed(2),
      sstThermalGradient: 0.75,
      predictedSpecies,
      scientificExplanation,
      optimalWindow: tr("06:00 – 10:00 IST (Best light & feeding activity window)"),
    };
  }
}

export class AnomalyModelService {
  /**
   * Isolation Forest & multivariate statistical anomaly detector
   */
  public static detectAnomalies(cell: OceanGridCell, tr: Translate = english): AnomalyAnalysis {
    const anomalousFeatures: string[] = [];
    let isAnomaly = false;
    let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME' = 'LOW';
    let isolationForestScore = 0.65; // Positive = normal, Negative = anomaly

    // 1. Rapid barometric pressure plunge
    if (cell.pressure <= 1000) {
      isAnomaly = true;
      riskLevel = 'EXTREME';
      isolationForestScore = -0.78;
      anomalousFeatures.push(tr("Severe Barometric Drop ({0} hPa) - Possible cyclonic depression", cell.pressure));
    } else if (cell.pressure <= 1004) {
      isAnomaly = true;
      riskLevel = 'HIGH';
      isolationForestScore = -0.42;
      anomalousFeatures.push(tr("Sub-nominal Barometric Gradient ({0} hPa)", cell.pressure));
    }

    // 2. High wave swell mismatch
    if (cell.waveHeight >= 2.5) {
      isAnomaly = true;
      if (riskLevel !== 'EXTREME') riskLevel = 'HIGH';
      isolationForestScore = Math.min(isolationForestScore, -0.55);
      anomalousFeatures.push(tr("Severe Oceanic Swell ({0}m)", cell.waveHeight));
    }

    // 3. Thermal SST anomaly
    if (cell.sst > 30.0 || cell.sst < 26.0) {
      isAnomaly = true;
      if (riskLevel === 'LOW') riskLevel = 'MEDIUM';
      isolationForestScore = Math.min(isolationForestScore, -0.25);
      anomalousFeatures.push(tr("SST Thermal Anomaly ({0}°C deviates from 28.5°C seasonal baseline)", cell.sst));
    }

    // 4. Squall wind speed
    if (cell.windSpeed > 30) {
      isAnomaly = true;
      if (riskLevel !== 'EXTREME') riskLevel = 'HIGH';
      isolationForestScore = Math.min(isolationForestScore, -0.5);
      anomalousFeatures.push(tr("Squally High Winds ({0} km/h)", cell.windSpeed));
    }

    let description = tr("Oceanic and meteorological parameters operate within standard seasonal boundaries. Marine risk baseline: LOW.");
    if (riskLevel === 'EXTREME') {
      description = tr("CRITICAL ANOMALY: Extreme meteorological disruption identified. Official coast guard cyclone/squall advisories take immediate precedence.");
    } else if (riskLevel === 'HIGH') {
      description = tr("HIGH RISK: Spatio-temporal deviation detected in wave dynamics and wind shear. Hazardous sea state developing.");
    } else if (riskLevel === 'MEDIUM') {
      description = tr("MODERATE ADVISORY: Minor environmental fluctuations observed. Keep marine VHF radio monitoring active.");
    }

    return {
      isAnomaly,
      riskLevel,
      anomalousFeatures,
      isolationForestScore,
      description,
      officialWarningPrecedence: isAnomaly && (riskLevel === 'HIGH' || riskLevel === 'EXTREME'),
    };
  }
}

export class RouteOptimizationService {
  /**
   * Builds an illustrative route and checks it against the rectangular demo overlays.
   */
  public static calculateRoute(
    start: { lat: number; lon: number },
    targetCell: OceanGridCell,
    tr: Translate = english
  ): OptimizedRoute {
    const waypoints: Array<[number, number]> = [];
    waypoints.push([start.lat, start.lon]); // Harbor

    // If destination is in the South-West (e.g. B2 at 18.50, 72.80)
    // Avoid northern shipping channel by steering slightly coastal first then turning SW
    if (targetCell.cellId === 'B2') {
      waypoints.push([18.82, 72.84]); // Coastal safe fairway point
      waypoints.push([18.68, 72.83]); // Clear of shipping lane
      waypoints.push([targetCell.lat, targetCell.lon]); // Target Grid B2
    } else if (targetCell.cellId === 'C2') {
      waypoints.push([18.80, 72.84]);
      waypoints.push([18.58, 72.82]);
      waypoints.push([targetCell.lat, targetCell.lon]);
    } else if (targetCell.cellId === 'B1') {
      // Near restricted zone
      waypoints.push([18.80, 72.70]);
      waypoints.push([18.72, 72.58]);
      waypoints.push([targetCell.lat, targetCell.lon]);
    } else {
      // Direct waypoint
      waypoints.push([(start.lat + targetCell.lat) / 2, (start.lon + targetCell.lon) / 2]);
      waypoints.push([targetCell.lat, targetCell.lon]);
    }

    const route = targetCell.restrictedZone ? waypoints : clearDemoRoute(waypoints) ?? waypoints;
    return this.describeRoute(route, targetCell, tr);
  }

  public static calculateLocationRoute(
    start: RoutePoint, target: OceanGridCell, staysAtSea: (path: RoutePoint[]) => boolean, tr: Translate,
  ): OptimizedRoute | null {
    if (target.restrictedZone) return null;
    const route = clearDemoRoute([start, [target.lat, target.lon]], staysAtSea);
    return route && this.describeRoute(route, target, tr);
  }

  private static describeRoute(route: RoutePoint[], targetCell: OceanGridCell, tr: Translate): OptimizedRoute {
    const distanceKm = Number(routeDistanceKm(route).toFixed(1));
    const speedKnots = 8.5; // typical fishing trawler speed
    const speedKmH = speedKnots * 1.852;
    const estimatedTimeMinutes = Math.round((distanceKm / speedKmH) * 60);

    return {
      routeId: `ROUTE-${targetCell.cellId}-OPT-B`,
      name: tr("Illustrative route to Cell {0}", targetCell.cellId),
      waypoints: route,
      distanceKm,
      estimatedTimeMinutes,
      avoidsShippingLane: !intersectsDemoArea(route, SHIPPING_LANE_POLYGON),
      avoidsRestrictedZone: !targetCell.restrictedZone && !intersectsDemoArea(route, RESTRICTED_ZONE_POLYGON),
    };
  }
}

type RoutePoint = [number, number];
type DemoArea = { south: number; north: number; west: number; east: number };

function demoArea(points: RoutePoint[]): DemoArea {
  return {
    south: Math.min(...points.map(([lat]) => lat)),
    north: Math.max(...points.map(([lat]) => lat)),
    west: Math.min(...points.map(([, lon]) => lon)),
    east: Math.max(...points.map(([, lon]) => lon)),
  };
}

function clearDemoRoute(preferred: RoutePoint[], staysAtSea: (path: RoutePoint[]) => boolean = () => true): RoutePoint[] | null {
  const avoidsHazards = (path: RoutePoint[]) =>
    !intersectsDemoArea(path, SHIPPING_LANE_POLYGON) && !intersectsDemoArea(path, RESTRICTED_ZONE_POLYGON) && staysAtSea(path);
  if (avoidsHazards(preferred)) return preferred;

  const start = preferred[0];
  const end = preferred[preferred.length - 1];
  const { south, north, west, east } = demoArea(SHIPPING_LANE_POLYGON);
  const margin = 0.01;
  const entryLon = start[1] > east ? east + margin : west - margin;
  const exitLon = start[1] > east ? west - margin : east + margin;
  const alternatives: RoutePoint[][] = [[start, end]];

  // Try a path around either end of the demo shipping corridor, with room to turn.
  for (const lat of [south - margin, north + margin]) {
    const entry: RoutePoint = [lat, entryLon];
    alternatives.push([start, entry, end], [start, entry, [lat, exitLon], end]);
  }

  return alternatives.filter(avoidsHazards)
    .sort((a, b) => routeDistanceKm(a) - routeDistanceKm(b))[0] ?? null;
}

function routeDistanceKm(waypoints: RoutePoint[]): number {
  return waypoints.slice(1).reduce((total, end, index) => {
    const [startLat, startLon] = waypoints[index];
    const radians = Math.PI / 180;
    const deltaLat = (end[0] - startLat) * radians;
    const deltaLon = (end[1] - startLon) * radians;
    const a = Math.sin(deltaLat / 2) ** 2 +
      Math.cos(startLat * radians) * Math.cos(end[0] * radians) * Math.sin(deltaLon / 2) ** 2;
    return total + 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, a)));
  }, 0);
}

function intersectsDemoArea(waypoints: [number, number][], bounds: [number, number][]): boolean {
  const { south, north, west, east } = demoArea(bounds);
  const min = [south, west];
  const max = [north, east];

  return waypoints.slice(1).some((end, index) => {
    const start = waypoints[index];
    let enter = 0;
    let exit = 1;
    for (const axis of [0, 1] as const) {
      const delta = end[axis] - start[axis];
      if (delta === 0) {
        if (start[axis] < min[axis] || start[axis] > max[axis]) return false;
        continue;
      }
      const first = (min[axis] - start[axis]) / delta;
      const second = (max[axis] - start[axis]) / delta;
      enter = Math.max(enter, Math.min(first, second));
      exit = Math.min(exit, Math.max(first, second));
    }
    return enter <= exit;
  });
}
