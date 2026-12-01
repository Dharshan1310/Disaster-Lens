export type RegionId =
  | "chennai_adyar_flood"
  | "cuddalore_cyclone_surge"
  | "nagapattinam_delta_inundation"
  | "custom_tn_site";

export type ScenarioType = "flood" | "cyclone" | "landslide" | "earthquake";

export interface WeatherSnapshot {
  temperatureC: number;
  rainMm: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  conditionLabel: string;
  fetchedAt: string;
}

export type ObjectClass =
  | "person"
  | "vehicle"
  | "building"
  | "road_blockage"
  | "flood_zone";

export type DamageLevel = "none" | "moderate" | "severe" | "critical";

export type SatelliteSource =
  | "ISRO Bhuvan / CartoSAT"
  | "Sentinel-1 SAR"
  | "Sentinel-2 Optical";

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

export interface CriticalFacility {
  id: string;
  name: string;
  type: "hospital" | "relief_camp" | "fire_station" | "helipad";
  lat: number;
  lng: number;
  status: "operational" | "congested" | "flooded";
}

export interface RoadSegment {
  id: string;
  name: string;
  lat1: number;
  lng1: number;
  lat2: number;
  lng2: number;
  status: "clear" | "waterlogged" | "blocked";
}

export type AgentName =
  | "Vision & Multi-Temporal Interpreter"
  | "Damage & Change Analyst"
  | "Geospatial & Access Reasoner"
  | "Priority & Triage Scorer"
  | "Emergency Response Planner";

export interface AgentStepReport {
  agentName: AgentName;
  status: "completed";
  summary: string;
  keyFindings: string[];
  latencyMs: number;
}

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

export interface GeoJsonPointGeometry {
  type: "Point";
  coordinates: [number, number];
}

export interface GeoJsonDetectedFeature {
  type: "Feature";
  id: string;
  geometry: GeoJsonPointGeometry;
  properties: {
    missionId: string;
    district: string;
    objectClass: ObjectClass;
    damageLevel: DamageLevel;
    confidence: number;
    positionalErrorMeters: number;
    bbox: [number, number, number, number];
  };
}

export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: GeoJsonDetectedFeature[];
}

export interface MultiTemporalChangeReport {
  hasComparison: boolean;
  summary: string;
  newlyFloodedZones: string[];
  structuralChanges: string[];
  newlyBlockedRoads: string[];
}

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
