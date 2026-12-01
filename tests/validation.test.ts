import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  safeErrorMessage,
  sanitizeString,
  validateTelemetry,
  validateUploadFile,
} from "@/lib/validation";

const VALID_PAYLOAD = {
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

describe("validation", () => {
  it("accepts valid Tamil Nadu telemetry", () => {
    const result = validateTelemetry(VALID_PAYLOAD);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.district).toBe("Chennai");
      expect(result.data.altitudeMeters).toBe(120);
    }
  });

  it("rejects out-of-range latitude and longitude", () => {
    const badLat = validateTelemetry({ ...VALID_PAYLOAD, droneLat: 95 });
    expect(badLat.ok).toBe(false);

    const badLng = validateTelemetry({ ...VALID_PAYLOAD, droneLng: -190 });
    expect(badLng.ok).toBe(false);
  });

  it("rejects invalid altitude and focal length", () => {
    const lowAlt = validateTelemetry({ ...VALID_PAYLOAD, altitudeMeters: 2 });
    expect(lowAlt.ok).toBe(false);

    const highAlt = validateTelemetry({
      ...VALID_PAYLOAD,
      altitudeMeters: 6000,
    });
    expect(highAlt.ok).toBe(false);

    const badFocal = validateTelemetry({ ...VALID_PAYLOAD, focalLengthMm: 0 });
    expect(badFocal.ok).toBe(false);

    const hugeFocal = validateTelemetry({
      ...VALID_PAYLOAD,
      focalLengthMm: 500,
    });
    expect(hugeFocal.ok).toBe(false);
  });

  it("rejects disallowed MIME types and oversized files", () => {
    const badMime = validateUploadFile({
      type: "application/x-msdownload",
      size: 1024,
      name: "payload.exe",
    });
    expect(badMime.ok).toBe(false);

    const oversized = validateUploadFile({
      type: "image/jpeg",
      size: MAX_UPLOAD_BYTES + 1,
      name: "huge.jpg",
    });
    expect(oversized.ok).toBe(false);

    const validImage = validateUploadFile({
      type: "image/jpeg",
      size: 1024 * 500,
      name: "adyar.jpg",
    });
    expect(validImage.ok).toBe(true);
  });

  it("sanitizes strings and redacts sensitive error messages", () => {
    expect(sanitizeString("<script>alert(1)</script> Chennai \n")).toBe(
      "alert(1) Chennai"
    );
    const leaked = new Error("Failed with GEMINI_API_KEY=AIzaSySecretKey123");
    expect(safeErrorMessage(leaked)).not.toContain("AIza");
    expect(safeErrorMessage(leaked)).not.toContain("GEMINI_API_KEY");
  });
});
