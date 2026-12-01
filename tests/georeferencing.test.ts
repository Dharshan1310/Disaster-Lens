import { describe, expect, it } from "vitest";
import {
  TAMIL_NADU_PROFILES,
  buildCsv,
  buildGeoJson,
  projectBboxToGround,
  projectDetectionsToGround,
} from "@/lib/georeferencing";
import type { TelemetryInput } from "@/types/disaster";

const CHENNAI_TELEMETRY: TelemetryInput = {
  regionId: "chennai_adyar_flood",
  district: "Chennai",
  droneLat: 13.0156,
  droneLng: 80.2415,
  altitudeMeters: 120,
  pitchDeg: -85,
  yawDeg: 35,
  rollDeg: 0,
  focalLengthMm: 24,
  sensorWidthMm: 13.2,
  imageWidthPx: 4000,
  imageHeightPx: 3000,
  timestamp: "2026-12-01T10:00:00Z",
  scenarioType: "flood",
  satelliteSource: "ISRO Bhuvan / CartoSAT",
};

describe("georeferencing", () => {
  it("contains Tamil Nadu regional profiles with real coordinates", () => {
    expect(TAMIL_NADU_PROFILES.chennai_adyar_flood.district).toBe("Chennai");
    expect(TAMIL_NADU_PROFILES.cuddalore_cyclone_surge.district).toBe(
      "Cuddalore"
    );
    expect(TAMIL_NADU_PROFILES.nagapattinam_delta_inundation.district).toBe(
      "Nagapattinam"
    );
    expect(
      TAMIL_NADU_PROFILES.chennai_adyar_flood.facilities.length
    ).toBeGreaterThan(0);
    expect(
      TAMIL_NADU_PROFILES.chennai_adyar_flood.roads.length
    ).toBeGreaterThan(0);
  });

  it("projects bounding boxes to ground coordinates within <= 10m benchmark", () => {
    const nadirPoint = projectBboxToGround(
      [480, 480, 520, 520],
      CHENNAI_TELEMETRY
    );

    expect(nadirPoint.estimatedLat).toBeGreaterThan(12.9);
    expect(nadirPoint.estimatedLat).toBeLessThan(13.1);
    expect(nadirPoint.estimatedLng).toBeGreaterThan(80.1);
    expect(nadirPoint.estimatedLng).toBeLessThan(80.35);
    expect(nadirPoint.positionalErrorMeters).toBeGreaterThan(0);
    expect(nadirPoint.positionalErrorMeters).toBeLessThanOrEqual(10);

    const georef = projectDetectionsToGround(
      [
        {
          id: "det-1",
          objectClass: "person",
          confidence: 0.94,
          bbox: [420, 460, 480, 540],
          damageLevel: "critical",
        },
        {
          id: "det-2",
          objectClass: "road_blockage",
          confidence: 0.88,
          bbox: [550, 320, 650, 420],
          damageLevel: "severe",
        },
      ],
      CHENNAI_TELEMETRY
    );

    expect(georef.objects).toHaveLength(2);
    expect(georef.meanPositionalErrorMeters).toBeGreaterThan(0);
    expect(georef.meanPositionalErrorMeters).toBeLessThanOrEqual(10.0);
    expect(georef.passes10mTarget).toBe(true);
  });

  it("flags passes10mTarget as false when high altitude exceeds 10m error", () => {
    const highAltTelemetry: TelemetryInput = {
      ...CHENNAI_TELEMETRY,
      altitudeMeters: 4500,
      pitchDeg: -50,
    };

    const georef = projectDetectionsToGround(
      [
        {
          objectClass: "flood_zone",
          confidence: 0.9,
          bbox: [100, 100, 400, 400],
          damageLevel: "severe",
        },
      ],
      highAltTelemetry
    );

    expect(georef.meanPositionalErrorMeters).toBeGreaterThan(10.0);
    expect(georef.passes10mTarget).toBe(false);
  });

  it("builds a valid GeoJSON FeatureCollection and clean CSV", () => {
    const georef = projectDetectionsToGround(
      [
        {
          id: "det-a",
          objectClass: "building",
          confidence: 0.91,
          bbox: [300, 300, 450, 450],
          damageLevel: "moderate",
        },
      ],
      CHENNAI_TELEMETRY
    );

    const geoJson = buildGeoJson(
      georef.objects,
      "TN-CHE-001",
      "Chennai",
      CHENNAI_TELEMETRY.timestamp
    );
    expect(geoJson.type).toBe("FeatureCollection");
    expect(geoJson.features).toHaveLength(1);
    expect(geoJson.features[0].geometry.type).toBe("Point");
    expect(geoJson.features[0].geometry.coordinates).toEqual([
      georef.objects[0].estimatedLng,
      georef.objects[0].estimatedLat,
    ]);
    expect(geoJson.features[0].properties.missionId).toBe("TN-CHE-001");
    expect(geoJson.features[0].properties.district).toBe("Chennai");
    expect(geoJson.features[0].properties.timestamp).toBe(
      CHENNAI_TELEMETRY.timestamp
    );

    const csv = buildCsv(georef.objects, CHENNAI_TELEMETRY.timestamp);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(
      "id,objectClass,damageLevel,confidence,estimatedLat,estimatedLng,positionalErrorMeters,bboxXMin,bboxYMin,bboxXMax,bboxYMax,timestamp"
    );
    expect(lines[1]).toContain("det-a,building,moderate,0.91");
    expect(lines[1]).toContain(CHENNAI_TELEMETRY.timestamp);
  });
});
