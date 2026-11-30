import { english, type Translate } from '../i18n/messages';
import { OceanGridCell, AgentDecisionResult, AgentReasoningStep, SystemScenario } from '../types/marine';
import { SafetyModelService, PFZModelService, AnomalyModelService, RouteOptimizationService } from './aiModelsService';
import { HARBOR_START_LOCATION } from '../data/mockOceanGrid';

export class AgenticMarineCore {
  /**
   * Main Agentic AI Orchestration pipeline:
   * Observe -> Reason -> Decide -> Recommend
   */
  public static executeAgenticPipeline(
    selectedCell: OceanGridCell,
    scenario: SystemScenario = 'normal',
    tr: Translate = english
  ): AgentDecisionResult {
    const trace: AgentReasoningStep[] = [];
    let stepCount = 1;

    // STEP 1: OBSERVE - Ingest & Fuse Data
    trace.push({
      stepNumber: stepCount++,
      agentName: tr("Data Fusion Agent"),
      action: 'INGEST_AND_ALIGN',
      observation: tr("Received multi-source telemetry for Sector (Lat {0}, Lon {1}). Chlorophyll: {2} mg/m³, SST: {3}°C, Wind: {4} km/h, Wave: {5}m, Tide: {6}m ({7}).", selectedCell.lat, selectedCell.lon, selectedCell.chlorophyll, selectedCell.sst, selectedCell.windSpeed, selectedCell.waveHeight, selectedCell.tideHeight, selectedCell.tide),
      inference: tr("Data fusion completed across 6 heterogeneous sources. Standardized 0.1° grid snapshot generated for Cell {0}.", selectedCell.cellId),
      status: 'completed',
      timestamp: '06:00:02 IST',
    });

    // STEP 2: SAFETY AGENT EVALUATION
    const safetyAnalysis = SafetyModelService.evaluateSafety(selectedCell, tr);
    trace.push({
      stepNumber: stepCount++,
      agentName: tr("Marine Safety Agent"),
      action: 'EVALUATE_SURFACE_SAFETY',
      observation: tr("Wave height is {0}m, Wind is {1} km/h ({2}° SW), Pressure is {3} hPa, Restricted status: {4}.", selectedCell.waveHeight, selectedCell.windSpeed, selectedCell.windDirection, selectedCell.pressure, selectedCell.restrictedZone ? tr("Restricted") : tr("Clear")),
      inference: tr("Safety Score evaluated at {0}/100 -> Status: {1}. {2}", safetyAnalysis.safetyScore, tr(safetyAnalysis.status), safetyAnalysis.warnings[0] || tr("Conditions within small-craft safety envelope.")),
      status: safetyAnalysis.status === 'UNSAFE' ? 'alert' : 'completed',
      timestamp: '06:00:04 IST',
    });

    // STEP 3: PFZ BIOMASS AGENT EVALUATION
    const pfzAnalysis = PFZModelService.evaluatePFZ(selectedCell, tr);
    trace.push({
      stepNumber: stepCount++,
      agentName: tr("PFZ Bio-Thermal Agent"),
      action: 'ANALYZE_FISHING_SUITABILITY',
      observation: tr("Chlorophyll-a productivity level: {0} mg/m³, Sea Surface Temp: {1}°C, Current velocity: {2} m/s, Historical catch benchmark: {3} kg.", selectedCell.chlorophyll, selectedCell.sst, selectedCell.currentSpeed, selectedCell.historicalCatch),
      inference: tr("PFZ Suitability Score: {0}% ({1}). Demo feeding window: {2}.", pfzAnalysis.suitabilityScore, tr(pfzAnalysis.category), pfzAnalysis.optimalWindow),
      status: 'completed',
      timestamp: '06:00:06 IST',
    });

    // STEP 4: ANOMALY DETECTION AGENT
    const anomalyAnalysis = AnomalyModelService.detectAnomalies(selectedCell, tr);
    trace.push({
      stepNumber: stepCount++,
      agentName: tr("Marine Anomaly Agent"),
      action: 'RULE_BASED_ANOMALY_SCAN',
      observation: tr("Demo anomaly index: {0}. Risk Category: {1}. Barometric pressure status: {2}.", anomalyAnalysis.isolationForestScore.toFixed(2), tr(anomalyAnalysis.riskLevel), selectedCell.pressure >= 1006 ? tr("Nominal") : tr("SUB-NOMINAL")),
      inference: anomalyAnalysis.isAnomaly
        ? tr("ANOMALY DETECTED: {0}.", anomalyAnalysis.anomalousFeatures.join(', '))
        : tr("Zero meteorological or oceanographic anomalies detected. Sea dynamics stable."),
      status: anomalyAnalysis.isAnomaly ? 'alert' : 'completed',
      timestamp: '06:00:08 IST',
    });

    // STEP 5: ROUTE OPTIMIZATION AGENT
    const optimizedRoute = RouteOptimizationService.calculateRoute(
      HARBOR_START_LOCATION,
      selectedCell,
      tr
    );
    trace.push({
      stepNumber: stepCount++,
      agentName: tr("Navigation & Route Agent"),
      action: 'CHECK_DEMO_ROUTE',
      observation: tr("Origin: {0} -> Target: Cell {1} ({2} km offshore). Northern Shipping Lane cross-traffic: {3}.", HARBOR_START_LOCATION.name, selectedCell.cellId, selectedCell.distanceFromCoastKm, tr(selectedCell.shippingActivity)),
      inference: !optimizedRoute.avoidsRestrictedZone || !optimizedRoute.avoidsShippingLane
        ? tr("The sample path intersects a marked hazard. The route will be hidden.")
        : tr("Sample path remains outside the demo overlays. Outbound distance: {0} km (~{1} min at 8.5 knots).", optimizedRoute.distanceKm, optimizedRoute.estimatedTimeMinutes),
      status: optimizedRoute.avoidsRestrictedZone && optimizedRoute.avoidsShippingLane ? 'completed' : 'alert',
      timestamp: '06:00:09 IST',
    });

    // STEP 6: AGENTIC DECISION SYNTHESIS & SAFETY OVERRIDE ENFORCEMENT
    let dispatchApproved = true;
    let verdictBadge: 'SAFE_TO_GO' | 'MODERATE_CAUTION' | 'DANGER_DO_NOT_GO' = 'SAFE_TO_GO';
    let verdictText = '';
    let decisionRationale = '';
    let safetyOverrideOccurred = false;

    // SCENARIO & RULE ENFORCEMENT: Safety ALWAYS overrides PFZ potential!
    if (selectedCell.restrictedZone) {
      dispatchApproved = false;
      verdictBadge = 'DANGER_DO_NOT_GO';
      safetyOverrideOccurred = true;
      verdictText = tr("FISHING PROHIBITED: Restricted Military / Petroleum Enclave");
      decisionRationale = tr("High bio-thermal potential ({0}%) detected, but entry into {1} is strictly banned by Indian Navy/Coast Guard regulations. Small crafts must stay clear.", pfzAnalysis.suitabilityScore, tr(selectedCell.restrictedZoneName || "Sector B1"));
    } else if (scenario === 'cyclone_alert' || safetyAnalysis.status === 'UNSAFE') {
      dispatchApproved = false;
      verdictBadge = 'DANGER_DO_NOT_GO';
      safetyOverrideOccurred = true;
      verdictText = tr("UNSAFE SEA CONDITIONS: DO NOT GO FISHING");
      decisionRationale = tr("PFZ Model indicates high potential ({0}%), but Safety Model detected hazardous sea conditions (Waves: {1}m, Wind: {2} km/h, Pressure: {3} hPa). The Agentic AI strictly prioritizes fisherman safety over catch potential. Stay in harbor.", pfzAnalysis.suitabilityScore, selectedCell.waveHeight, selectedCell.windSpeed, selectedCell.pressure);
    } else if (!optimizedRoute.avoidsRestrictedZone || !optimizedRoute.avoidsShippingLane) {
      dispatchApproved = false;
      verdictBadge = 'DANGER_DO_NOT_GO';
      safetyOverrideOccurred = true;
      verdictText = tr("NO CLEAR ROUTE IN THIS SCENARIO");
      decisionRationale = tr("The illustrative route crosses a marked hazard. No route is shown for this cell.");
    } else if (safetyAnalysis.status === 'MODERATE') {
      dispatchApproved = true;
      verdictBadge = 'MODERATE_CAUTION';
      verdictText = tr("CONDITIONS MODERATE: Proceed With High Vigilance");
      decisionRationale = tr("Favorable fishing potential ({0}%) in early hours, but moderate afternoon swell ({1}m) and breeze ({2} km/h) forecasted. Undertake short trip only and return before afternoon deterioration.", pfzAnalysis.suitabilityScore, selectedCell.waveHeight, selectedCell.windSpeed);
    } else {
      dispatchApproved = true;
      verdictBadge = 'SAFE_TO_GO';
      verdictText = tr("FISHING CONDITIONS: SUITABLE & OPTIMAL");
      decisionRationale = tr("Sea conditions are safe (Safety Score: {0}/100, Waves: {1}m, Wind: {2} km/h). PFZ Bio-thermal model identifies prime feeding concentration (Suitability: {3}%) with following tide stream.", safetyAnalysis.safetyScore, selectedCell.waveHeight, selectedCell.windSpeed, pfzAnalysis.suitabilityScore);
    }

    trace.push({
      stepNumber: stepCount++,
      agentName: tr("Agentic Core Synthesizer"),
      action: 'SYNTHESIZE_ACTIONABLE_DECISION',
      observation: tr("Safety Status: {0} (Score {1}) | PFZ Suitability: {2}% | Anomaly Risk: {3}.", tr(safetyAnalysis.status), safetyAnalysis.safetyScore, pfzAnalysis.suitabilityScore, tr(anomalyAnalysis.riskLevel)),
      inference: safetyOverrideOccurred
        ? tr("[SAFETY OVERRIDE ENFORCED] High catch potential DOES NOT override life safety. Outputting NO-GO advisory.")
        : tr("The sample conditions and route support an outbound trip in this scenario."),
      status: dispatchApproved ? 'completed' : 'overridden',
      timestamp: '06:00:11 IST',
    });

    const avoidInstructions: string[] = [];
    if (selectedCell.shippingActivity !== 'LOW') {
      avoidInstructions.push(tr("Avoid crossing Northern Shipping Corridor without active lookout"));
    }
    if (selectedCell.distanceFromCoastKm > 25) {
      avoidInstructions.push(tr("Do not venture past 15 nautical miles without VHF Channel 16 radio operational"));
    }
    if (dispatchApproved) {
      avoidInstructions.push(tr("Return to harbor before conditions deteriorate ({0})", safetyAnalysis.recommendedReturnTime));
    }

    return {
      dispatchApproved,
      verdictText,
      verdictBadge,
      safetyScore: safetyAnalysis.safetyScore,
      pfzSuitabilityScore: pfzAnalysis.suitabilityScore,
      bestCell: selectedCell,
      bestFishingWindow: dispatchApproved ? (verdictBadge === 'MODERATE_CAUTION' ? tr("06:00 – 09:00 IST") : tr("06:00 – 10:00 IST")) : tr("No departure window"),
      recommendedRoute: dispatchApproved ? optimizedRoute : null,
      hourlyForecast: dispatchApproved ? safetyAnalysis.hourlyForecast : safetyAnalysis.hourlyForecast.map((period) => ({
        ...period,
        status: 'UNSAFE',
        note: tr("Departure blocked in this scenario"),
      })),
      avoidInstructions,
      marineAnomalyLevel: anomalyAnalysis.riskLevel,
      returnBefore: dispatchApproved ? safetyAnalysis.recommendedReturnTime : tr("Do not depart"),
      lastUpdated: selectedCell.lastUpdated,
      reasoningTrace: trace,
      decisionRationale,
      safetyOverrideOccurred,
    };
  }
}
