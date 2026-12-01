import type {
  RegionId,
  SatelliteSource,
  ScenarioType,
  TelemetryInput,
} from "../types/disaster";

/** Allowed image and video MIME types for disaster media uploads. */
export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
] as const;

/** Maximum permitted upload size in bytes (8 MB). */
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

const DEFAULT_STRING_MAX_LEN = 120;
const MAX_SAFE_ERROR_LEN = 180;
const LAT_MIN = -90;
const LAT_MAX = 90;
const LNG_MIN = -180;
const LNG_MAX = 180;
const ALTITUDE_MIN_M = 5;
const ALTITUDE_MAX_M = 5000;
const PITCH_ROLL_LIMIT_DEG = 180;
const YAW_LIMIT_DEG = 360;
const FOCAL_MIN_MM = 1;
const FOCAL_MAX_MM = 300;
const SENSOR_MIN_MM = 1;
const SENSOR_MAX_MM = 100;

const VALID_REGION_IDS: ReadonlySet<RegionId> = new Set([
  "chennai_adyar_flood",
  "cuddalore_cyclone_surge",
  "nagapattinam_delta_inundation",
  "custom_tn_site",
]);

const VALID_SCENARIO_TYPES: ReadonlySet<ScenarioType> = new Set([
  "flood",
  "cyclone",
  "landslide",
  "earthquake",
]);

const VALID_SATELLITE_SOURCES: ReadonlySet<SatelliteSource> = new Set([
  "ISRO Bhuvan / CartoSAT",
  "Sentinel-1 SAR",
  "Sentinel-2 Optical",
]);

/** Discriminated validation outcome. */
export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Strips control characters and HTML tags, collapses whitespace, and truncates
 * user-supplied strings to a safe maximum length.
 */
export function sanitizeString(
  input: unknown,
  maxLength = DEFAULT_STRING_MAX_LEN
): string {
  if (typeof input !== "string") {
    return "";
  }
  return input
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function inRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

/**
 * Validates UAV GNSS coordinates, gimbal attitude, camera intrinsics, and
 * Tamil Nadu mission metadata against physical and security bounds.
 */
export function validateTelemetry(
  raw: unknown
): ValidationResult<TelemetryInput> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Telemetry payload must be a JSON object." };
  }

  const record = raw as Record<string, unknown>;

  const regionId = sanitizeString(record.regionId, 64) as RegionId;
  if (!VALID_REGION_IDS.has(regionId)) {
    return { ok: false, error: "Invalid regionId specified." };
  }

  const scenarioType = sanitizeString(record.scenarioType, 32) as ScenarioType;
  if (!VALID_SCENARIO_TYPES.has(scenarioType)) {
    return { ok: false, error: "Invalid scenarioType specified." };
  }

  const satelliteSource = sanitizeString(
    record.satelliteSource,
    64
  ) as SatelliteSource;
  if (!VALID_SATELLITE_SOURCES.has(satelliteSource)) {
    return { ok: false, error: "Invalid satelliteSource specified." };
  }

  const district = sanitizeString(record.district, 80);
  if (!district) {
    return { ok: false, error: "District name is required." };
  }

  const timestamp =
    sanitizeString(record.timestamp, 64) || new Date().toISOString();

  const droneLat = parseFiniteNumber(record.droneLat);
  if (droneLat === null || !inRange(droneLat, LAT_MIN, LAT_MAX)) {
    return { ok: false, error: "droneLat must be between -90 and 90." };
  }

  const droneLng = parseFiniteNumber(record.droneLng);
  if (droneLng === null || !inRange(droneLng, LNG_MIN, LNG_MAX)) {
    return { ok: false, error: "droneLng must be between -180 and 180." };
  }

  const altitudeMeters = parseFiniteNumber(record.altitudeMeters);
  if (
    altitudeMeters === null ||
    !inRange(altitudeMeters, ALTITUDE_MIN_M, ALTITUDE_MAX_M)
  ) {
    return {
      ok: false,
      error: "altitudeMeters must be between 5 and 5000 meters.",
    };
  }

  const pitchDeg = parseFiniteNumber(record.pitchDeg);
  if (
    pitchDeg === null ||
    !inRange(pitchDeg, -PITCH_ROLL_LIMIT_DEG, PITCH_ROLL_LIMIT_DEG)
  ) {
    return { ok: false, error: "pitchDeg must be between -180 and 180." };
  }

  const yawDeg = parseFiniteNumber(record.yawDeg);
  if (yawDeg === null || !inRange(yawDeg, -YAW_LIMIT_DEG, YAW_LIMIT_DEG)) {
    return { ok: false, error: "yawDeg must be between -360 and 360." };
  }

  const rollDeg = parseFiniteNumber(record.rollDeg);
  if (
    rollDeg === null ||
    !inRange(rollDeg, -PITCH_ROLL_LIMIT_DEG, PITCH_ROLL_LIMIT_DEG)
  ) {
    return { ok: false, error: "rollDeg must be between -180 and 180." };
  }

  const focalLengthMm = parseFiniteNumber(record.focalLengthMm);
  if (
    focalLengthMm === null ||
    !inRange(focalLengthMm, FOCAL_MIN_MM, FOCAL_MAX_MM)
  ) {
    return { ok: false, error: "focalLengthMm must be between 1 and 300 mm." };
  }

  const sensorWidthMm = parseFiniteNumber(record.sensorWidthMm);
  if (
    sensorWidthMm === null ||
    !inRange(sensorWidthMm, SENSOR_MIN_MM, SENSOR_MAX_MM)
  ) {
    return { ok: false, error: "sensorWidthMm must be between 1 and 100 mm." };
  }

  const imageWidthPx = parseFiniteNumber(record.imageWidthPx);
  if (imageWidthPx === null || imageWidthPx <= 0) {
    return { ok: false, error: "imageWidthPx must be greater than 0." };
  }

  const imageHeightPx = parseFiniteNumber(record.imageHeightPx);
  if (imageHeightPx === null || imageHeightPx <= 0) {
    return { ok: false, error: "imageHeightPx must be greater than 0." };
  }

  return {
    ok: true,
    data: {
      regionId,
      district,
      droneLat,
      droneLng,
      altitudeMeters,
      pitchDeg,
      yawDeg,
      rollDeg,
      focalLengthMm,
      sensorWidthMm,
      imageWidthPx: Math.round(imageWidthPx),
      imageHeightPx: Math.round(imageHeightPx),
      timestamp,
      scenarioType,
      satelliteSource,
    },
  };
}

/**
 * Validates uploaded media MIME type and file size against the 8 MB limit.
 */
export function validateUploadFile(file: {
  type?: string;
  size?: number;
  name?: string;
}): ValidationResult<{ mimeType: string; sizeBytes: number; fileName: string }> {
  const mimeType = sanitizeString(file.type, 64).toLowerCase();
  const isAllowedMime = (ALLOWED_MIME_TYPES as readonly string[]).includes(
    mimeType
  );

  if (!isAllowedMime) {
    return {
      ok: false,
      error:
        "Unsupported file type. Allowed formats: JPEG, PNG, WebP, MP4, WebM.",
    };
  }

  const sizeBytes = typeof file.size === "number" ? file.size : -1;
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: "Uploaded file is empty or unreadable." };
  }

  if (sizeBytes > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: "File exceeds maximum allowed size of 8 MB.",
    };
  }

  const fileName = sanitizeString(file.name, DEFAULT_STRING_MAX_LEN) || "upload";

  return {
    ok: true,
    data: {
      mimeType,
      sizeBytes,
      fileName,
    },
  };
}

/**
 * Returns a sanitized client-safe error message without leaking stack traces,
 * file paths, or environment variable secrets.
 */
export function safeErrorMessage(
  err: unknown,
  fallback = "Unable to process disaster assessment request."
): string {
  if (!(err instanceof Error)) {
    return fallback;
  }

  const msg = err.message ?? "";
  if (
    msg.includes("GEMINI_API_KEY") ||
    msg.includes("AIza") ||
    msg.includes("process.env") ||
    msg.includes("\\") ||
    msg.includes("/") ||
    msg.includes("\n") ||
    msg.length > MAX_SAFE_ERROR_LEN
  ) {
    return fallback;
  }

  return sanitizeString(msg, MAX_SAFE_ERROR_LEN) || fallback;
}
