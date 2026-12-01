import type {
  CriticalFacility,
  RegionId,
  RoadSegment,
  ScenarioType,
  TelemetryInput,
} from "@/types/disaster";

/** Baseline geospatial profile for a Tamil Nadu disaster sector. */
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

const DEFAULT_CUSTOM_LAT = 11.1271;
const DEFAULT_CUSTOM_LNG = 78.6569;

/** Pre-configured Tamil Nadu coastal and urban flood/cyclone profiles. */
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

/**
 * Returns the baseline Tamil Nadu facilities and road corridors for a region,
 * or synthesizes a local sector profile around custom coordinates.
 */
export function getRegionalProfile(
  regionId: RegionId,
  telemetry?: Pick<
    TelemetryInput,
    "district" | "droneLat" | "droneLng" | "scenarioType"
  >
): RegionalProfile {
  if (regionId !== "custom_tn_site") {
    return TAMIL_NADU_PROFILES[regionId];
  }

  const lat = telemetry?.droneLat ?? DEFAULT_CUSTOM_LAT;
  const lng = telemetry?.droneLng ?? DEFAULT_CUSTOM_LNG;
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
