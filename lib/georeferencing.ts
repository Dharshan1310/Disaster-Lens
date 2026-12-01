import type {
  DamageLevel,
  DetectedObject,
  GeoJsonFeatureCollection,
  ObjectClass,
  TelemetryInput,
} from "../types/disaster";
export {
  getRegionalProfile,
  TAMIL_NADU_PROFILES,
  type RegionalProfile,
} from "./tnProfiles";

/** Raw unprojected detection produced by multimodal vision inference. */
export interface RawDetectionInput {
  id?: string;
  objectClass: ObjectClass;
  confidence: number;
  bbox: [number, number, number, number];
  damageLevel: DamageLevel;
}

/** Ground-projected WGS84 coordinate and 1-sigma positional error in meters. */
export interface ProjectedPoint {
  estimatedLat: number;
  estimatedLng: number;
  positionalErrorMeters: number;
}

/** Mean Earth radius in meters (WGS84 spherical approximation). */
export const EARTH_RADIUS_METERS = 6_371_000;
const DEG_TO_RAD = Math.PI / 180;
const METERS_PER_DEG_LAT = EARTH_RADIUS_METERS * DEG_TO_RAD;

/** Maximum allowed mean positional error (meters) for the <=10m benchmark. */
export const TARGET_ERROR_THRESHOLD_METERS = 10.0;

const NORMALIZED_BBOX_SCALE = 1000;
const GIMBAL_NADIR_THRESHOLD_DEG = -45;
const GIMBAL_NADIR_OFFSET_DEG = 90;
const MIN_DOWN_DIRECTION = 0.12;
const MIN_ATTITUDE_DENOM = 0.25;
const MIN_COS_LAT = 0.1;
const GNSS_CEP_METERS = 1.5;
const GSD_PIXEL_QUANTIZATION = 2.0;
const ATTITUDE_SIGMA_DEG = 0.8;
const COORD_PRECISION_DECIMALS = 6;
const METRIC_PRECISION_DECIMALS = 2;
const CONFIDENCE_PRECISION_DECIMALS = 3;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Projects a normalized [xMin, yMin, xMax, yMax] (0..1000) bounding box center
 * onto WGS84 coordinates using a pinhole camera + UAV GNSS ray-ground model.
 *
 * Accepts both nadir-offset pitch (-45..45 deg, 0 = straight down) and
 * gimbal-horizon pitch (-90 = straight down, 0 = horizon).
 */
export function projectBboxToGround(
  bbox: [number, number, number, number],
  telemetry: TelemetryInput
): ProjectedPoint {
  const [xMin, yMin, xMax, yMax] = bbox;
  const cx = clamp((xMin + xMax) / 2, 0, NORMALIZED_BBOX_SCALE);
  const cy = clamp((yMin + yMax) / 2, 0, NORMALIZED_BBOX_SCALE);

  const aspectRatio = telemetry.imageHeightPx / telemetry.imageWidthPx;
  const sensorHeightMm = telemetry.sensorWidthMm * aspectRatio;

  const xCam = (cx / NORMALIZED_BBOX_SCALE - 0.5) * telemetry.sensorWidthMm;
  const yCam = (0.5 - cy / NORMALIZED_BBOX_SCALE) * sensorHeightMm;
  const zCam = telemetry.focalLengthMm;

  const norm = Math.hypot(xCam, yCam, zCam) || 1;
  const rx0 = xCam / norm;
  const ry0 = yCam / norm;
  const rz0 = zCam / norm;

  const offNadirPitchDeg =
    telemetry.pitchDeg <= GIMBAL_NADIR_THRESHOLD_DEG
      ? GIMBAL_NADIR_OFFSET_DEG + telemetry.pitchDeg
      : telemetry.pitchDeg;
  const pitchRad = offNadirPitchDeg * DEG_TO_RAD;
  const rollRad = telemetry.rollDeg * DEG_TO_RAD;
  const yawRad = telemetry.yawDeg * DEG_TO_RAD;

  // 1. Roll around camera forward axis
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const rx1 = rx0 * cosR - rz0 * sinR;
  const ry1 = ry0;
  const rz1 = rx0 * sinR + rz0 * cosR;

  // 2. Pitch around camera right axis
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const rx2 = rx1;
  const ry2 = ry1 * cosP + rz1 * sinP;
  const rz2 = -ry1 * sinP + rz1 * cosP;

  // 3. Yaw clockwise from North
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const eastDir = rx2 * cosY + ry2 * sinY;
  const northDir = -rx2 * sinY + ry2 * cosY;
  const downDir = Math.max(rz2, MIN_DOWN_DIRECTION);

  const slantRangeMeters = telemetry.altitudeMeters / downDir;
  const eastMeters = slantRangeMeters * eastDir;
  const northMeters = slantRangeMeters * northDir;

  const cosLat = Math.max(Math.cos(telemetry.droneLat * DEG_TO_RAD), MIN_COS_LAT);
  const estimatedLat = roundTo(
    telemetry.droneLat + northMeters / METERS_PER_DEG_LAT,
    COORD_PRECISION_DECIMALS
  );
  const estimatedLng = roundTo(
    telemetry.droneLng + eastMeters / (METERS_PER_DEG_LAT * cosLat),
    COORD_PRECISION_DECIMALS
  );

  const gsdMeters =
    (slantRangeMeters * telemetry.sensorWidthMm) /
    (telemetry.focalLengthMm * telemetry.imageWidthPx);
  const pixelErrorMeters = GSD_PIXEL_QUANTIZATION * gsdMeters;
  const attitudeErrorMeters =
    (slantRangeMeters * Math.tan(ATTITUDE_SIGMA_DEG * DEG_TO_RAD)) /
    Math.max(downDir, MIN_ATTITUDE_DENOM);

  const positionalErrorMeters = roundTo(
    Math.hypot(GNSS_CEP_METERS, pixelErrorMeters, attitudeErrorMeters),
    METRIC_PRECISION_DECIMALS
  );

  return { estimatedLat, estimatedLng, positionalErrorMeters };
}

/**
 * Projects all raw detections to ground coordinates and evaluates whether
 * the mission satisfies the <= 10.0m mean positional error target.
 */
export function georeferenceObjects(
  rawObjects: RawDetectionInput[],
  telemetry: TelemetryInput
): {
  objects: DetectedObject[];
  meanPositionalErrorMeters: number;
  passes10mTarget: boolean;
} {
  const objects: DetectedObject[] = rawObjects.map((item, idx) => {
    const projected = projectBboxToGround(item.bbox, telemetry);
    return {
      id: item.id?.trim() || `det-${idx + 1}`,
      objectClass: item.objectClass,
      confidence: roundTo(clamp(item.confidence, 0, 1), CONFIDENCE_PRECISION_DECIMALS),
      bbox: item.bbox,
      damageLevel: item.damageLevel,
      estimatedLat: projected.estimatedLat,
      estimatedLng: projected.estimatedLng,
      positionalErrorMeters: projected.positionalErrorMeters,
    };
  });

  const meanPositionalErrorMeters =
    objects.length === 0
      ? 0
      : roundTo(
          objects.reduce((sum, obj) => sum + obj.positionalErrorMeters, 0) /
            objects.length,
          METRIC_PRECISION_DECIMALS
        );

  return {
    objects,
    meanPositionalErrorMeters,
    passes10mTarget: meanPositionalErrorMeters <= TARGET_ERROR_THRESHOLD_METERS,
  };
}

/** Alias for {@link georeferenceObjects} used by the assessment API route. */
export const projectDetectionsToGround = georeferenceObjects;

/**
 * Builds a GeoJSON FeatureCollection of Point detections with bounding boxes,
 * estimated WGS84 coordinates, mission metadata, and ISO timestamp.
 */
export function buildGeoJson(
  objects: DetectedObject[],
  missionId: string,
  district: string,
  timestamp = new Date().toISOString()
): GeoJsonFeatureCollection {
  return {
    type: "FeatureCollection",
    features: objects.map((obj) => ({
      type: "Feature",
      id: obj.id,
      geometry: {
        type: "Point",
        coordinates: [obj.estimatedLng, obj.estimatedLat],
      },
      properties: {
        missionId,
        district,
        timestamp,
        objectClass: obj.objectClass,
        damageLevel: obj.damageLevel,
        confidence: obj.confidence,
        positionalErrorMeters: obj.positionalErrorMeters,
        bbox: obj.bbox,
      },
    })),
  };
}

const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (typeof value === "string" && CSV_FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes georeferenced detections into RFC-4180 CSV with class, damage,
 * confidence, WGS84 coordinates, positional error, bounding box, and timestamp.
 */
export function buildCsv(
  objects: DetectedObject[],
  timestamp = new Date().toISOString()
): string {
  const header = [
    "id",
    "objectClass",
    "damageLevel",
    "confidence",
    "estimatedLat",
    "estimatedLng",
    "positionalErrorMeters",
    "bboxXMin",
    "bboxYMin",
    "bboxXMax",
    "bboxYMax",
    "timestamp",
  ].join(",");

  const rows = objects.map((obj) =>
    [
      obj.id,
      obj.objectClass,
      obj.damageLevel,
      obj.confidence,
      obj.estimatedLat,
      obj.estimatedLng,
      obj.positionalErrorMeters,
      obj.bbox[0],
      obj.bbox[1],
      obj.bbox[2],
      obj.bbox[3],
      timestamp,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [header, ...rows].join("\n");
}
