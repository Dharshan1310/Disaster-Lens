import type {
  CriticalFacility,
  DamageLevel,
  DetectedObject,
  GeoJsonFeatureCollection,
  ObjectClass,
  RegionId,
  RoadSegment,
  ScenarioType,
  TelemetryInput,
} from "../types/disaster";

export interface RegionalProfile {
  regionId: RegionId;
  regionLabel: string;
  district: string;
  defaultLat: number;
  defaultLng: number;
  defaultScenario: ScenarioType;
  facilities: CriticalFacility[];
  roads: RoadSegment[];
}

export interface RawDetectionInput {
  id?: string;
  objectClass: ObjectClass;
  confidence: number;
  bbox: [number, number, number, number];
  damageLevel: DamageLevel;
}

export interface ProjectedPoint {
  estimatedLat: number;
  estimatedLng: number;
  positionalErrorMeters: number;
}

const DEG_TO_RAD = Math.PI / 180;
const METERS_PER_DEG_LAT = 111_320;
const TARGET_ERROR_THRESHOLD_METERS = 10.0;

export const TAMIL_NADU_PROFILES: Record<
  Exclude<RegionId, "custom_tn_site">,
  RegionalProfile
> = {
  chennai_adyar_flood: {
    regionId: "chennai_adyar_flood",
    regionLabel: "Chennai Adyar / Kotturpuram Flood Basin",
    district: "Chennai",
    defaultLat: 13.0156,
    defaultLng: 80.2415,
    defaultScenario: "flood",
    facilities: [
      {
        id: "fac-chn-hosp-1",
        name: "Kauvery Hospital Alwarpet",
        type: "hospital",
        lat: 13.0334,
        lng: 80.2528,
        status: "operational",
      },
      {
        id: "fac-chn-camp-1",
        name: "Kotturpuram Corporation Relief Camp",
        type: "relief_camp",
        lat: 13.0179,
        lng: 80.2442,
        status: "congested",
      },
      {
        id: "fac-chn-fire-1",
        name: "Guindy Fire & Rescue Station",
        type: "fire_station",
        lat: 13.0086,
        lng: 80.2206,
        status: "operational",
      },
      {
        id: "fac-chn-heli-1",
        name: "Anna University Campus Helipad",
        type: "helipad",
        lat: 13.0111,
        lng: 80.2363,
        status: "operational",
      },
    ],
    roads: [
      {
        id: "rd-chn-1",
        name: "Kotturpuram Bridge / Gandhi Mandapam Rd",
        lat1: 13.0198,
        lng1: 80.2411,
        lat2: 13.0119,
        lng2: 80.2402,
        status: "waterlogged",
      },
      {
        id: "rd-chn-2",
        name: "Sardar Patel Rd (Adyar – Guindy)",
        lat1: 13.0065,
        lng1: 80.2562,
        lat2: 13.0088,
        lng2: 80.2219,
        status: "clear",
      },
      {
        id: "rd-chn-3",
        name: "Anna Salai (Saidapet – Little Mount)",
        lat1: 13.0214,
        lng1: 80.2245,
        lat2: 13.0124,
        lng2: 80.2239,
        status: "blocked",
      },
    ],
  },
  cuddalore_cyclone_surge: {
    regionId: "cuddalore_cyclone_surge",
    regionLabel: "Cuddalore Uppanar / Silver Beach Cyclone Surge",
    district: "Cuddalore",
    defaultLat: 11.748,
    defaultLng: 79.7714,
    defaultScenario: "cyclone",
    facilities: [
      {
        id: "fac-cud-hosp-1",
        name: "Govt. Headquarters Hospital Cuddalore",
        type: "hospital",
        lat: 11.7463,
        lng: 79.7641,
        status: "congested",
      },
      {
        id: "fac-cud-camp-1",
        name: "Devanampattinam Cyclone Shelter",
        type: "relief_camp",
        lat: 11.7438,
        lng: 79.7849,
        status: "flooded",
      },
      {
        id: "fac-cud-fire-1",
        name: "Cuddalore OT Fire & Rescue Station",
        type: "fire_station",
        lat: 11.7376,
        lng: 79.7728,
        status: "operational",
      },
      {
        id: "fac-cud-heli-1",
        name: "Manjakuppam Stadium Helipad",
        type: "helipad",
        lat: 11.7524,
        lng: 79.7594,
        status: "operational",
      },
    ],
    roads: [
      {
        id: "rd-cud-1",
        name: "Silver Beach Coastal Approach Rd",
        lat1: 11.7451,
        lng1: 79.7736,
        lat2: 11.7419,
        lng2: 79.7867,
        status: "blocked",
      },
      {
        id: "rd-cud-2",
        name: "Cuddalore – Chidambaram NH-32",
        lat1: 11.7478,
        lng1: 79.7634,
        lat2: 11.7294,
        lng2: 79.7611,
        status: "waterlogged",
      },
      {
        id: "rd-cud-3",
        name: "Semmandalam – Manjakuppam Link Rd",
        lat1: 11.7568,
        lng1: 79.7525,
        lat2: 11.7511,
        lng2: 79.7638,
        status: "clear",
      },
    ],
  },
  nagapattinam_delta_inundation: {
    regionId: "nagapattinam_delta_inundation",
    regionLabel: "Nagapattinam Cauvery Delta Lowland",
    district: "Nagapattinam",
    defaultLat: 10.7672,
    defaultLng: 79.8449,
    defaultScenario: "flood",
    facilities: [
      {
        id: "fac-ngp-hosp-1",
        name: "Govt. Medical College Hospital Nagapattinam",
        type: "hospital",
        lat: 10.7746,
        lng: 79.8321,
        status: "operational",
      },
      {
        id: "fac-ngp-camp-1",
        name: "Velankanni Coastal Relief Centre",
        type: "relief_camp",
        lat: 10.6845,
        lng: 79.8504,
        status: "congested",
      },
      {
        id: "fac-ngp-fire-1",
        name: "Nagapattinam Fire & Rescue Station",
        type: "fire_station",
        lat: 10.7641,
        lng: 79.8415,
        status: "operational",
      },
      {
        id: "fac-ngp-heli-1",
        name: "Nagapattinam Port Helipad",
        type: "helipad",
        lat: 10.7618,
        lng: 79.8529,
        status: "operational",
      },
    ],
    roads: [
      {
        id: "rd-ngp-1",
        name: "ECR Nagapattinam – Velankanni Corridor",
        lat1: 10.7612,
        lng1: 79.8438,
        lat2: 10.6874,
        lng2: 79.8482,
        status: "waterlogged",
      },
      {
        id: "rd-ngp-2",
        name: "NH-83 Nagapattinam – Keezhvelur",
        lat1: 10.7695,
        lng1: 79.8364,
        lat2: 10.7581,
        lng2: 79.7796,
        status: "clear",
      },
      {
        id: "rd-ngp-3",
        name: "Harbour Approach & Kadambadi Lowland Rd",
        lat1: 10.7642,
        lng1: 79.8462,
        lat2: 10.7615,
        lng2: 79.8535,
        status: "blocked",
      },
    ],
  },
};

export function getRegionalProfile(
  regionId: RegionId,
  telemetry?: Pick<TelemetryInput, "district" | "droneLat" | "droneLng" | "scenarioType">
): RegionalProfile {
  if (regionId !== "custom_tn_site") {
    return TAMIL_NADU_PROFILES[regionId];
  }

  const lat = telemetry?.droneLat ?? 11.1271;
  const lng = telemetry?.droneLng ?? 78.6569;
  const district = telemetry?.district?.trim() || "Tamil Nadu";

  return {
    regionId: "custom_tn_site",
    regionLabel: `${district} Custom Assessment Sector`,
    district,
    defaultLat: lat,
    defaultLng: lng,
    defaultScenario: telemetry?.scenarioType ?? "flood",
    facilities: [
      {
        id: "fac-custom-hosp-1",
        name: `${district} District General Hospital`,
        type: "hospital",
        lat: Number((lat + 0.0085).toFixed(6)),
        lng: Number((lng - 0.0062).toFixed(6)),
        status: "operational",
      },
      {
        id: "fac-custom-camp-1",
        name: `${district} Nodal Relief Camp`,
        type: "relief_camp",
        lat: Number((lat - 0.0042).toFixed(6)),
        lng: Number((lng + 0.0054).toFixed(6)),
        status: "congested",
      },
      {
        id: "fac-custom-heli-1",
        name: `${district} Emergency Helipad`,
        type: "helipad",
        lat: Number((lat + 0.0031).toFixed(6)),
        lng: Number((lng + 0.0041).toFixed(6)),
        status: "operational",
      },
    ],
    roads: [
      {
        id: "rd-custom-1",
        name: `${district} Primary Arterial Corridor`,
        lat1: Number((lat - 0.006).toFixed(6)),
        lng1: Number((lng - 0.004).toFixed(6)),
        lat2: Number((lat + 0.006).toFixed(6)),
        lng2: Number((lng + 0.004).toFixed(6)),
        status: "waterlogged",
      },
    ],
  };
}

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
 * Pitch convention: accepts both nadir-offset (-45..45 deg, 0 = straight down)
 * and gimbal-horizon (-90 = straight down, 0 = horizon).
 */
export function projectBboxToGround(
  bbox: [number, number, number, number],
  telemetry: TelemetryInput
): ProjectedPoint {
  const [xMin, yMin, xMax, yMax] = bbox;
  const cx = clamp((xMin + xMax) / 2, 0, 1000);
  const cy = clamp((yMin + yMax) / 2, 0, 1000);

  const aspectRatio = telemetry.imageHeightPx / telemetry.imageWidthPx;
  const sensorHeightMm = telemetry.sensorWidthMm * aspectRatio;

  // Normalized image-plane offsets in mm relative to optical center
  const xCam = (cx / 1000 - 0.5) * telemetry.sensorWidthMm;
  const yCam = (0.5 - cy / 1000) * sensorHeightMm;
  const zCam = telemetry.focalLengthMm;

  // Normalize ray in camera frame (pointing along +zCam = nadir when unrotated)
  const norm = Math.hypot(xCam, yCam, zCam) || 1;
  const rx0 = xCam / norm;
  const ry0 = yCam / norm;
  const rz0 = zCam / norm;

  // Convert gimbal pitch to off-nadir forward tilt
  const offNadirPitchDeg =
    telemetry.pitchDeg <= -45 ? 90 + telemetry.pitchDeg : telemetry.pitchDeg;
  const pitchRad = offNadirPitchDeg * DEG_TO_RAD;
  const rollRad = telemetry.rollDeg * DEG_TO_RAD;
  const yawRad = telemetry.yawDeg * DEG_TO_RAD;

  // 1. Apply roll around camera forward/y axis (tilts xCam into downward z)
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const rx1 = rx0 * cosR - rz0 * sinR;
  const ry1 = ry0;
  const rz1 = rx0 * sinR + rz0 * cosR;

  // 2. Apply pitch around camera right/x axis (tilts yCam forward/up)
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const rx2 = rx1;
  const ry2 = ry1 * cosP + rz1 * sinP;
  const rz2 = -ry1 * sinP + rz1 * cosP;

  // 3. Apply yaw clockwise from North (maps camera +y -> North, +x -> East)
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const eastDir = rx2 * cosY + ry2 * sinY;
  const northDir = -rx2 * sinY + ry2 * cosY;
  const downDir = Math.max(rz2, 0.12); // Prevent grazing-horizon divergence

  const slantRangeMeters = telemetry.altitudeMeters / downDir;
  const eastMeters = slantRangeMeters * eastDir;
  const northMeters = slantRangeMeters * northDir;

  const cosLat = Math.max(Math.cos(telemetry.droneLat * DEG_TO_RAD), 0.1);
  const estimatedLat = roundTo(
    telemetry.droneLat + northMeters / METERS_PER_DEG_LAT,
    6
  );
  const estimatedLng = roundTo(
    telemetry.droneLng + eastMeters / (METERS_PER_DEG_LAT * cosLat),
    6
  );

  // Positional uncertainty model (1-sigma CEP in meters):
  // - UAV GNSS horizontal CEP (~1.5 m)
  // - Ground Sample Distance (GSD) pixel quantization (~2 px)
  // - Attitude/gimbal jitter (~0.8 deg) amplified by slant range and obliquity
  const gnssCepMeters = 1.5;
  const gsdMeters =
    (slantRangeMeters * telemetry.sensorWidthMm) /
    (telemetry.focalLengthMm * telemetry.imageWidthPx);
  const pixelErrorMeters = 2.0 * gsdMeters;
  const attitudeSigmaRad = 0.8 * DEG_TO_RAD;
  const attitudeErrorMeters =
    (slantRangeMeters * Math.tan(attitudeSigmaRad)) / Math.max(downDir, 0.25);

  const positionalErrorMeters = roundTo(
    Math.hypot(gnssCepMeters, pixelErrorMeters, attitudeErrorMeters),
    2
  );

  return {
    estimatedLat,
    estimatedLng,
    positionalErrorMeters,
  };
}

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
      confidence: roundTo(clamp(item.confidence, 0, 1), 3),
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
          2
        );

  return {
    objects,
    meanPositionalErrorMeters,
    passes10mTarget: meanPositionalErrorMeters <= TARGET_ERROR_THRESHOLD_METERS,
  };
}

export const projectDetectionsToGround = georeferenceObjects;

export function buildGeoJson(
  objects: DetectedObject[],
  missionId: string,
  district: string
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
        objectClass: obj.objectClass,
        damageLevel: obj.damageLevel,
        confidence: obj.confidence,
        positionalErrorMeters: obj.positionalErrorMeters,
        bbox: obj.bbox,
      },
    })),
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(objects: DetectedObject[]): string {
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
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [header, ...rows].join("\n");
}
