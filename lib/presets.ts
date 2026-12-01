import type { RegionId, TelemetryInput } from "@/types/disaster";

export interface RegionPresetOption {
  id: RegionId;
  label: string;
  description: string;
  sampleImageUrl: string;
  sampleCaption: string;
  telemetry: Omit<TelemetryInput, "timestamp">;
}

export const REGION_PRESETS: RegionPresetOption[] = [
  {
    id: "chennai_adyar_flood",
    label: "Chennai Adyar Flood Basin",
    description: "Kuthambakkam / Adyar – Kotturpuram urban inundation",
    sampleImageUrl: "/samples/chennai-adyar-flood.png",
    sampleCaption: "Adyar / Kotturpuram UAV Flood Frame",
    telemetry: {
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
      scenarioType: "flood",
      satelliteSource: "ISRO Bhuvan / CartoSAT",
    },
  },
  {
    id: "cuddalore_cyclone_surge",
    label: "Cuddalore Cyclone Surge",
    description: "Uppanar River & Silver Beach coastal storm-surge sector",
    sampleImageUrl: "/samples/cuddalore-cyclone-surge.png",
    sampleCaption: "Silver Beach / Cuddalore UAV Cyclone Frame",
    telemetry: {
      regionId: "cuddalore_cyclone_surge",
      district: "Cuddalore",
      droneLat: 11.748,
      droneLng: 79.7714,
      altitudeMeters: 140,
      pitchDeg: -80,
      yawDeg: 110,
      rollDeg: 1,
      focalLengthMm: 24,
      sensorWidthMm: 13.2,
      imageWidthPx: 4000,
      imageHeightPx: 3000,
      scenarioType: "cyclone",
      satelliteSource: "Sentinel-1 SAR",
    },
  },
  {
    id: "nagapattinam_delta_inundation",
    label: "Nagapattinam Delta Lowland",
    description: "Cauvery Delta coastal & Velankanni – ECR lowland basin",
    sampleImageUrl: "/samples/nagapattinam-delta-flood.png",
    sampleCaption: "Nagapattinam Delta UAV Inundation Frame",
    telemetry: {
      regionId: "nagapattinam_delta_inundation",
      district: "Nagapattinam",
      droneLat: 10.7672,
      droneLng: 79.8449,
      altitudeMeters: 130,
      pitchDeg: -84,
      yawDeg: 165,
      rollDeg: 0,
      focalLengthMm: 24,
      sensorWidthMm: 13.2,
      imageWidthPx: 4000,
      imageHeightPx: 3000,
      scenarioType: "flood",
      satelliteSource: "Sentinel-2 Optical",
    },
  },
  {
    id: "custom_tn_site",
    label: "Custom TN Site",
    description: "Click the Tamil Nadu map or enter district coordinates",
    sampleImageUrl: "/samples/chennai-adyar-flood.png",
    sampleCaption: "Tamil Nadu Reference Aerial Frame",
    telemetry: {
      regionId: "custom_tn_site",
      district: "Tiruvallur",
      droneLat: 13.0279,
      droneLng: 80.0642,
      altitudeMeters: 110,
      pitchDeg: -85,
      yawDeg: 0,
      rollDeg: 0,
      focalLengthMm: 24,
      sensorWidthMm: 13.2,
      imageWidthPx: 4000,
      imageHeightPx: 3000,
      scenarioType: "flood",
      satelliteSource: "ISRO Bhuvan / CartoSAT",
    },
  },
];
