/** Supported Tamil Nadu assessment basin presets or custom site. */
export type RegionId =
  | "chennai_adyar_flood"
  | "cuddalore_cyclone_surge"
  | "nagapattinam_delta_inundation"
  | "custom_tn_site";

/** Supported disaster hazard scenarios. */
export type ScenarioType = "flood" | "cyclone" | "landslide" | "earthquake";

/** Real-time meteorological snapshot fetched from Open-Meteo. */
export interface WeatherSnapshot {
  temperatureC: number;
  rainMm: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  conditionLabel: string;
  fetchedAt: string;
}

/** Detectable disaster-relevant object classes. */
export type ObjectClass =
  | "person"
  | "vehicle"
  | "building"
  | "road_blockage"
  | "flood_zone";

/** Severity classification for detected objects and infrastructure. */
export type DamageLevel = "none" | "moderate" | "severe" | "critical";

/** Earth-observation / satellite fusion source metadata. */
export type SatelliteSource =
  | "ISRO Bhuvan / CartoSAT"
  | "Sentinel-1 SAR"
  | "Sentinel-2 Optical";

/** Validated UAV GNSS, gimbal attitude, and camera intrinsics telemetry. */
export interface TelemetryInput {
  regionId: RegionId;
  district: string;
  droneLat: number;
  droneLng: number;
  altitudeMeters: number;
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
  focalLengthMm: number;
  sensorWidthMm: number;
  imageWidthPx: number;
  imageHeightPx: number;
  timestamp: string;
  scenarioType: ScenarioType;
  satelliteSource: SatelliteSource;
}

/** Georeferenced object detection with WGS84 coordinates and error estimate. */
export interface DetectedObject {
  id: string;
  objectClass: ObjectClass;
  confidence: number;
  bbox: [number, number, number, number];
  damageLevel: DamageLevel;
  estimatedLat: number;
  estimatedLng: number;
  positionalErrorMeters: number;
}

/** Critical emergency response facility in the Tamil Nadu sector. */
export interface CriticalFacility {
  id: string;
  name: string;
  type: "hospital" | "relief_camp" | "fire_station" | "helipad";
  lat: number;
  lng: number;
  status: "operational" | "congested" | "flooded";
}

/** Road corridor segment with live passability status. */
export interface RoadSegment {
  id: string;
  name: string;
  lat1: number;
  lng1: number;
  lat2: number;
  lng2: number;
  status: "clear" | "waterlogged" | "blocked";
}

/** Canonical names of the 5 specialized DisasterAI reasoning agents. */
export type AgentName =
  | "Vision & Multi-Temporal Interpreter"
  | "Damage & Change Analyst"
  | "Geospatial & Access Reasoner"
  | "Priority & Triage Scorer"
  | "Emergency Response Planner";

/** Structured execution report for a single reasoning agent. */
export interface AgentStepReport {
  agentName: AgentName;
  status: "completed";
  summary: string;
  keyFindings: string[];
  latencyMs: number;
}

/** Ranked triage zone with NDRF/SDRF/TNSDMA dispatch recommendations. */
export interface PriorityZone {
  zoneId: string;
  name: string;
  district: string;
  lat: number;
  lng: number;
  urgencyScore: number;
  affectedPopulationEstimate: number;
  roadAccess: "clear" | "partially_blocked" | "cut_off";
  nearestFacility: string;
  dispatchPlan: {
    teams: string;
    equipment: string;
    supplies: string;
  };
  rationale: string;
}

/** GeoJSON Point geometry in [longitude, latitude] order. */
export interface GeoJsonPointGeometry {
  type: "Point";
  coordinates: [number, number];
}

/** GeoJSON Feature representing a single georeferenced detection. */
export interface GeoJsonDetectedFeature {
  type: "Feature";
  id: string;
  geometry: GeoJsonPointGeometry;
  properties: {
    missionId: string;
    district: string;
    timestamp: string;
    objectClass: ObjectClass;
    damageLevel: DamageLevel;
    confidence: number;
    positionalErrorMeters: number;
    bbox: [number, number, number, number];
  };
}

/** GeoJSON FeatureCollection containing all georeferenced detections. */
export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: GeoJsonDetectedFeature[];
}

/** Pre-disaster vs. post-disaster multi-temporal change detection report. */
export interface MultiTemporalChangeReport {
  hasComparison: boolean;
  summary: string;
  newlyFloodedZones: string[];
  structuralChanges: string[];
  newlyBlockedRoads: string[];
}

/** Complete output payload returned by POST /api/assess. */
export interface AssessmentResult {
  missionId: string;
  regionLabel: string;
  district: string;
  timestamp: string;
  scenarioSummary: string;
  objects: DetectedObject[];
  meanPositionalErrorMeters: number;
  passes10mTarget: boolean;
  facilities: CriticalFacility[];
  roads: RoadSegment[];
  agents: AgentStepReport[];
  priorityZones: PriorityZone[];
  multiTemporalChange?: MultiTemporalChangeReport;
  geoJsonFeatureCollection: GeoJsonFeatureCollection;
  csvContent: string;
}
