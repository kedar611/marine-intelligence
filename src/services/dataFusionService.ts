import { english, type Translate } from '../i18n/messages';
import { OceanGridCell } from '../types/marine';

export interface RawDataSourceRecord {
  sourceName: 'ISRO_Oceansat' | 'IMD_Weather' | 'INCOIS_Ocean' | 'Tide_Gauge' | 'AIS_Vessel_Traffic' | 'Fisheries_Dept';
  rawParams: Record<string, string | number | boolean>;
  timestamp: string;
  spatialResolution: string;
  originalCoordinates: string;
  qualityFlag: 'GOOD' | 'INTERPOLATED' | 'UNCERTAIN';
}

export interface FusedDataPipelineStep {
  stepIndex: number;
  title: string;
  description: string;
  inputSummary: string;
  outputSummary: string;
  status: 'SUCCESS' | 'WARNING' | 'PROCESSING';
}

export interface FeatureVector {
  cellId: string;
  vector: number[];
  labels: string[];
  normalizedVector: number[];
}

export class DataFusionService {
  /**
   * Generates step-by-step audit trail for the Data Fusion Layer
   */
  public static getFusionPipelineSteps(cell: OceanGridCell, tr: Translate = english): FusedDataPipelineStep[] {
    return [
      {
        stepIndex: 1,
        title: tr("JOB 1 — Multi-Source Ingestion"),
        description: tr("The sample records represent satellite, weather, wave and current models, tide gauges, AIS, and fisheries logbooks."),
        inputSummary: tr("6 Heterogeneous sources: Satellite @ 1km res, Weather @ 10km res, Ocean Buoy @ 5km res, Tide Gauge point-source, AIS stream @ 30s interval."),
        outputSummary: tr("Raw records retrieved with disparate timestamps and coordinate systems."),
        status: 'SUCCESS',
      },
      {
        stepIndex: 2,
        title: tr("JOB 2 — Data Cleaning & Validation"),
        description: tr("Example checks for cloud-obscured readings, pressure ({0} hPa), and tide height ({1} m).", cell.pressure, cell.tideHeight),
        inputSummary: tr("Raw sensor values checked against oceanographic domain thresholds."),
        outputSummary: tr("Cleaned continuous variables without null or outlier values."),
        status: 'SUCCESS',
      },
      {
        stepIndex: 3,
        title: tr("JOB 3 — Spatial Alignment"),
        description: tr("Bilinear interpolation and geospatial binning into standard 0.1° x 0.1° coastal ocean grid cell. Point coordinates (Lat {0}, Lon {1}) mapped onto unified bounding polygon for Cell {2}.", cell.lat, cell.lon, cell.cellId),
        inputSummary: tr("Coordinates mapped into discrete Grid Cell {0} (Lat {1}, Lon {2}).", cell.cellId, cell.lat.toFixed(2), cell.lon.toFixed(2)),
        outputSummary: tr("Harmonized spatial boundary assigned."),
        status: 'SUCCESS',
      },
      {
        stepIndex: 4,
        title: tr("JOB 4 — Temporal Synchronization"),
        description: tr("This sample illustrates how observations with different sampling rates could be aligned to {0}.", cell.lastUpdated),
        inputSummary: tr("Multiple temporal timestamps transformed to standardized 06:00 IST baseline."),
        outputSummary: tr("Unified temporal snapshot generated for Cell {0}.", cell.cellId),
        status: 'SUCCESS',
      },
      {
        stepIndex: 5,
        title: tr("JOB 5 — Model-Ready Feature Vector Synthesis"),
        description: tr("Transformed categorical values (Tide High/Low, Shipping Activity, Restricted Zone) and continuous variables into normalized numeric feature vector ready for Safety, PFZ, and Anomaly ML models."),
        inputSummary: tr("12 ocean and weather measurements from the selected grid cell."),
        outputSummary: tr("12-dimensional normalized feature vector for inspection."),
        status: 'SUCCESS',
      },
    ];
  }

  /**
   * Produces the raw data sources that contributed to a specific grid cell
   */
  public static getRawSourceBreakdown(cell: OceanGridCell, tr: Translate = english): RawDataSourceRecord[] {
    return [
      {
        sourceName: 'ISRO_Oceansat',
        rawParams: {
          [tr("Chlorophyll-a")]: tr("{0} mg/m³", cell.chlorophyll),
          [tr("Sea Surface Temp (SST)")]: `${cell.sst} °C`,
          [tr("Ocean Colour Index")]: tr("0.74 (Phytoplankton Active)"),
          [tr("Cloud Mask")]: tr("Clear Sky (0% occlusion)"),
        },
        timestamp: '31 Aug 2026 04:30 IST',
        spatialResolution: tr("1 km x 1 km raster"),
        originalCoordinates: tr("Lat {0}, Lon {1}", cell.lat.toFixed(4), cell.lon.toFixed(4)),
        qualityFlag: 'GOOD',
      },
      {
        sourceName: 'IMD_Weather',
        rawParams: {
          [tr("Surface Wind Speed")]: tr("{0} km/h", cell.windSpeed),
          [tr("Wind Direction")]: tr("{0}° (SW Monsoonal Flow)", cell.windDirection),
          [tr("Accumulated Rainfall")]: tr("{0} mm", cell.rainfall),
          [tr("Atmospheric Pressure")]: tr("{0} hPa", cell.pressure),
          [tr("Visibility")]: tr("9.5 km"),
        },
        timestamp: '31 Aug 2026 05:45 IST',
        spatialResolution: tr("0.1° Numerical Weather Prediction (NWP)"),
        originalCoordinates: tr("Grid node ({0}, {1})", cell.lat, cell.lon),
        qualityFlag: 'GOOD',
      },
      {
        sourceName: 'INCOIS_Ocean',
        rawParams: {
          [tr("Significant Wave Height")]: `${cell.waveHeight} m`,
          [tr("Wave Peak Period")]: tr("6.8 sec"),
          [tr("Surface Current Velocity")]: `${cell.currentSpeed} m/s`,
          [tr("Current Bearing")]: `${cell.currentDirection}°`,
          [tr("Sea Surface Salinity")]: tr("35.4 PSU"),
        },
        timestamp: '31 Aug 2026 05:00 IST',
        spatialResolution: tr("1/12° Global Ocean Physics Model"),
        originalCoordinates: tr("Lat {0}, Lon {1}", cell.lat.toFixed(3), cell.lon.toFixed(3)),
        qualityFlag: 'GOOD',
      },
      {
        sourceName: 'Tide_Gauge',
        rawParams: {
          [tr("Tide Phase")]: cell.tide,
          [tr("Water Level Height")]: tr("{0} m (Above Chart Datum)", cell.tideHeight),
          [tr("Tidal Stream Rate")]: tr("0.3 knots"),
        },
        timestamp: '31 Aug 2026 06:00 IST',
        spatialResolution: tr("Coastal Hydrographic Sensor"),
        originalCoordinates: tr("Apollo Bunder / Sassoon Station"),
        qualityFlag: 'GOOD',
      },
      {
        sourceName: 'AIS_Vessel_Traffic',
        rawParams: {
          [tr("Vessel Density")]: tr("{0} Traffic Density", cell.shippingActivity),
          [tr("Restricted Security Perimeter")]: cell.restrictedZone ? tr("ACTIVE RESTRICTION") : tr("CLEAR WATERS"),
          [tr("Vessel Count in 5km Radius")]: cell.shippingActivity === 'HIGH' ? 14 : cell.shippingActivity === 'MEDIUM' ? 5 : 1,
        },
        timestamp: '31 Aug 2026 05:58 IST',
        spatialResolution: tr("Real-time AIS Class A/B Transponder"),
        originalCoordinates: tr("Cell {0}", cell.cellId),
        qualityFlag: 'GOOD',
      },
      {
        sourceName: 'Fisheries_Dept',
        rawParams: {
          [tr("Seasonal Catch Average")]: tr("{0} kg / voyage", cell.historicalCatch),
          [tr("Dominant Pelagic Stocks")]: cell.dominantSpecies.join(', '),
          [tr("Bathymetry Sounding")]: tr("{0} meters", cell.depthMeters),
        },
        timestamp: 'Historical Logbook 2024-2026',
        spatialResolution: tr("Fisheries Statistical Block 18-72"),
        originalCoordinates: tr("Block {0}", cell.cellId),
        qualityFlag: 'GOOD',
      },
    ];
  }

  /**
   * Generates model-ready normalized feature vector
   */
  public static extractFeatureVector(cell: OceanGridCell, tr: Translate = english): FeatureVector {
    const raw = [
      cell.chlorophyll,
      cell.sst,
      cell.windSpeed,
      cell.rainfall,
      cell.pressure,
      cell.waveHeight,
      cell.currentSpeed,
      cell.tideHeight,
      cell.depthMeters,
      cell.shippingActivity === 'LOW' ? 0.2 : cell.shippingActivity === 'MEDIUM' ? 0.5 : 0.9,
      cell.restrictedZone ? 1.0 : 0.0,
      cell.historicalCatch,
    ];

    const labels = [
      tr("Chlorophyll-a (mg/m³)"),
      tr("SST (°C)"),
      tr("Wind Speed (km/h)"),
      tr("Rainfall (mm)"),
      tr("Pressure (hPa)"),
      tr("Wave Height (m)"),
      tr("Current Speed (m/s)"),
      tr("Tide Height (m)"),
      tr("Depth (m)"),
      tr("Shipping Density Index"),
      tr("Restricted Zone Flag"),
      tr("Historical Catch (kg)"),
    ];

    // Normalized between 0 and 1
    const normalized = [
      Math.min(1, cell.chlorophyll / 5.0),
      Math.min(1, Math.max(0, (cell.sst - 24) / 10)),
      Math.min(1, cell.windSpeed / 50),
      Math.min(1, cell.rainfall / 50),
      Math.min(1, Math.max(0, (cell.pressure - 980) / 40)),
      Math.min(1, cell.waveHeight / 4.0),
      Math.min(1, cell.currentSpeed / 2.0),
      Math.min(1, cell.tideHeight / 5.0),
      Math.min(1, cell.depthMeters / 150),
      cell.shippingActivity === 'LOW' ? 0.2 : cell.shippingActivity === 'MEDIUM' ? 0.5 : 0.9,
      cell.restrictedZone ? 1.0 : 0.0,
      Math.min(1, cell.historicalCatch / 150),
    ];

    return {
      cellId: cell.cellId,
      vector: raw,
      labels,
      normalizedVector: normalized.map((value) => Math.max(0, value)),
    };
  }
}
