import type { RawDetectionInput } from "@/lib/georeferencing";
import { sanitizeString } from "@/lib/validation";
import type { GeminiAssessmentPayload } from "@/lib/assess/schema";
import type {
  AgentName,
  AgentStepReport,
  CriticalFacility,
  DamageLevel,
  MultiTemporalChangeReport,
  ObjectClass,
  PriorityZone,
  RoadSegment,
  TelemetryInput,
} from "@/types/disaster";

const BBOX_SCALE_MAX = 1000;
const DEFAULT_BBOX: [number, number, number, number] = [400, 400, 600, 600];
const DEFAULT_DETECTION_CONFIDENCE = 0.75;
const MIN_AGENT_LATENCY_MS = 180;
const DEFAULT_URGENCY_SCORE = 50;
const URGENCY_MIN = 1;
const URGENCY_MAX = 100;

const VALID_OBJECT_CLASSES: ReadonlySet<ObjectClass> = new Set([
  "person",
  "vehicle",
  "building",
  "road_blockage",
  "flood_zone",
]);

const VALID_DAMAGE_LEVELS: ReadonlySet<DamageLevel> = new Set([
  "none",
  "moderate",
  "severe",
  "critical",
]);

const REQUIRED_AGENTS: readonly AgentName[] = [
  "Vision & Multi-Temporal Interpreter",
  "Damage & Change Analyst",
  "Geospatial & Access Reasoner",
  "Priority & Triage Scorer",
  "Emergency Response Planner",
];

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Normalizes raw Gemini detections and clamps bounding boxes to 0..1000. */
export function normalizeDetections(
  rawList: GeminiAssessmentPayload["detections"]
): RawDetectionInput[] {
  if (!Array.isArray(rawList)) return [];

  const normalized: RawDetectionInput[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item || typeof item !== "object") continue;

    const objectClass = VALID_OBJECT_CLASSES.has(item.objectClass as ObjectClass)
      ? (item.objectClass as ObjectClass)
      : "building";
    const damageLevel = VALID_DAMAGE_LEVELS.has(item.damageLevel as DamageLevel)
      ? (item.damageLevel as DamageLevel)
      : "moderate";

    const rawBox = Array.isArray(item.bbox) ? item.bbox : DEFAULT_BBOX;
    const x1 = clamp(Number(rawBox[0]) || 0, 0, BBOX_SCALE_MAX);
    const y1 = clamp(Number(rawBox[1]) || 0, 0, BBOX_SCALE_MAX);
    const x2 = clamp(Number(rawBox[2]) || 0, 0, BBOX_SCALE_MAX);
    const y2 = clamp(Number(rawBox[3]) || 0, 0, BBOX_SCALE_MAX);

    normalized.push({
      id: sanitizeString(item.id, 32) || `det-${i + 1}`,
      objectClass,
      confidence: clamp(
        Number(item.confidence) || DEFAULT_DETECTION_CONFIDENCE,
        0,
        1
      ),
      bbox: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)],
      damageLevel,
    });
  }

  return normalized;
}

/** Normalizes critical facilities returned by Gemini with regional fallback. */
export function normalizeFacilities(
  rawList: GeminiAssessmentPayload["facilities"],
  fallback: CriticalFacility[]
): CriticalFacility[] {
  if (!Array.isArray(rawList) || rawList.length === 0) return fallback;

  const validTypes = new Set(["hospital", "relief_camp", "fire_station", "helipad"]);
  const validStatuses = new Set(["operational", "congested", "flooded"]);

  return rawList
    .filter(
      (f) =>
        f &&
        typeof f.name === "string" &&
        Number.isFinite(f.lat) &&
        Number.isFinite(f.lng)
    )
    .map((f, idx) => ({
      id: sanitizeString(f.id, 32) || `fac-${idx + 1}`,
      name: sanitizeString(f.name, 100) || `Facility ${idx + 1}`,
      type: validTypes.has(String(f.type))
        ? (f.type as CriticalFacility["type"])
        : "relief_camp",
      lat: Number(f.lat),
      lng: Number(f.lng),
      status: validStatuses.has(String(f.status))
        ? (f.status as CriticalFacility["status"])
        : "operational",
    }));
}

/** Normalizes road corridor segments returned by Gemini with regional fallback. */
export function normalizeRoads(
  rawList: GeminiAssessmentPayload["roads"],
  fallback: RoadSegment[]
): RoadSegment[] {
  if (!Array.isArray(rawList) || rawList.length === 0) return fallback;

  const validStatuses = new Set(["clear", "waterlogged", "blocked"]);

  return rawList
    .filter(
      (r) =>
        r &&
        typeof r.name === "string" &&
        Number.isFinite(r.lat1) &&
        Number.isFinite(r.lng1) &&
        Number.isFinite(r.lat2) &&
        Number.isFinite(r.lng2)
    )
    .map((r, idx) => ({
      id: sanitizeString(r.id, 32) || `rd-${idx + 1}`,
      name: sanitizeString(r.name, 100) || `Corridor ${idx + 1}`,
      lat1: Number(r.lat1),
      lng1: Number(r.lng1),
      lat2: Number(r.lat2),
      lng2: Number(r.lng2),
      status: validStatuses.has(String(r.status))
        ? (r.status as RoadSegment["status"])
        : "waterlogged",
    }));
}

/** Ensures all 5 specialized agent reports are populated and sanitized. */
export function normalizeAgents(
  rawList: GeminiAssessmentPayload["agents"],
  elapsedMs: number
): AgentStepReport[] {
  const byName = new Map<
    string,
    NonNullable<GeminiAssessmentPayload["agents"]>[number]
  >();
  if (Array.isArray(rawList)) {
    for (const entry of rawList) {
      if (entry?.agentName) byName.set(entry.agentName, entry);
    }
  }

  const defaultLatency = Math.max(
    MIN_AGENT_LATENCY_MS,
    Math.round(elapsedMs / REQUIRED_AGENTS.length)
  );

  return REQUIRED_AGENTS.map((agentName) => {
    const match = byName.get(agentName);
    const findings = Array.isArray(match?.keyFindings)
      ? match.keyFindings.map((item) => sanitizeString(item, 220)).filter(Boolean)
      : [];

    return {
      agentName,
      status: "completed",
      summary:
        sanitizeString(match?.summary, 400) ||
        `${agentName} completed structured sector evaluation.`,
      keyFindings:
        findings.length > 0
          ? findings
          : ["Completed analysis for active Tamil Nadu telemetry sector."],
      latencyMs:
        typeof match?.latencyMs === "number" && match.latencyMs > 0
          ? Math.round(match.latencyMs)
          : defaultLatency,
    };
  });
}

/** Normalizes ranked Priority Zones and NDRF/SDRF/TNSDMA dispatch plans. */
export function normalizePriorityZones(
  rawList: GeminiAssessmentPayload["priorityZones"],
  telemetry: TelemetryInput
): PriorityZone[] {
  if (!Array.isArray(rawList)) return [];

  const validAccess = new Set(["clear", "partially_blocked", "cut_off"]);

  return rawList
    .filter((z) => z && typeof z.name === "string")
    .map((z, idx) => ({
      zoneId: sanitizeString(z.zoneId, 32) || `zone-${idx + 1}`,
      name: sanitizeString(z.name, 100) || `${telemetry.district} Zone ${idx + 1}`,
      district: sanitizeString(z.district, 60) || telemetry.district,
      lat: Number.isFinite(z.lat) ? Number(z.lat) : telemetry.droneLat,
      lng: Number.isFinite(z.lng) ? Number(z.lng) : telemetry.droneLng,
      urgencyScore: Math.round(
        clamp(Number(z.urgencyScore) || DEFAULT_URGENCY_SCORE, URGENCY_MIN, URGENCY_MAX)
      ),
      affectedPopulationEstimate: Math.max(
        0,
        Math.round(Number(z.affectedPopulationEstimate) || 0)
      ),
      roadAccess: validAccess.has(String(z.roadAccess))
        ? (z.roadAccess as PriorityZone["roadAccess"])
        : "partially_blocked",
      nearestFacility:
        sanitizeString(z.nearestFacility, 100) ||
        `${telemetry.district} District General Hospital`,
      dispatchPlan: {
        teams:
          sanitizeString(z.dispatchPlan?.teams, 180) ||
          "NDRF 4th Bn (Arakkonam) + TN SDRF Swift-Water Unit",
        equipment:
          sanitizeString(z.dispatchPlan?.equipment, 180) ||
          "Inflatable rescue boats, high-capacity dewatering pumps, SATCOM terminal",
        supplies:
          sanitizeString(z.dispatchPlan?.supplies, 180) ||
          "TNSDMA dry ration kits, potable water pouches, trauma medical packs",
      },
      rationale:
        sanitizeString(z.rationale, 320) ||
        "Prioritized based on inundation extent, vulnerable population, and corridor access.",
    }));
}

/** Normalizes optional pre-disaster vs. post-disaster change detection output. */
export function normalizeMultiTemporalChange(
  rawMt: GeminiAssessmentPayload["multiTemporalChange"],
  hasBeforeImage: boolean
): MultiTemporalChangeReport | undefined {
  if (!hasBeforeImage) return undefined;

  const cleanList = (arr?: string[]) =>
    Array.isArray(arr)
      ? arr.map((item) => sanitizeString(item, 180)).filter(Boolean)
      : [];

  return {
    hasComparison: true,
    summary:
      sanitizeString(rawMt?.summary, 400) ||
      "Pre-disaster vs. post-disaster multi-temporal comparison completed.",
    newlyFloodedZones: cleanList(rawMt?.newlyFloodedZones),
    structuralChanges: cleanList(rawMt?.structuralChanges),
    newlyBlockedRoads: cleanList(rawMt?.newlyBlockedRoads),
  };
}
