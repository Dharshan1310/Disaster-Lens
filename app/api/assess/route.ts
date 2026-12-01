import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import {
  buildCsv,
  buildGeoJson,
  getRegionalProfile,
  projectDetectionsToGround,
  type RawDetectionInput,
} from "@/lib/georeferencing";
import {
  safeErrorMessage,
  sanitizeString,
  validateTelemetry,
  validateUploadFile,
} from "@/lib/validation";
import { fetchOpenMeteoWeather } from "@/lib/weather";
import type {
  AgentName,
  AgentStepReport,
  AssessmentResult,
  CriticalFacility,
  DamageLevel,
  MultiTemporalChangeReport,
  ObjectClass,
  PriorityZone,
  RoadSegment,
  TelemetryInput,
  WeatherSnapshot,
} from "@/types/disaster";

export const runtime = "nodejs";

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

interface GeminiAssessmentPayload {
  scenarioSummary?: string;
  detections?: Array<{
    id?: string;
    objectClass?: string;
    confidence?: number;
    bbox?: number[];
    damageLevel?: string;
  }>;
  facilities?: Array<{
    id?: string;
    name?: string;
    type?: string;
    lat?: number;
    lng?: number;
    status?: string;
  }>;
  roads?: Array<{
    id?: string;
    name?: string;
    lat1?: number;
    lng1?: number;
    lat2?: number;
    lng2?: number;
    status?: string;
  }>;
  agents?: Array<{
    agentName?: string;
    summary?: string;
    keyFindings?: string[];
    latencyMs?: number;
  }>;
  priorityZones?: Array<{
    zoneId?: string;
    name?: string;
    district?: string;
    lat?: number;
    lng?: number;
    urgencyScore?: number;
    affectedPopulationEstimate?: number;
    roadAccess?: string;
    nearestFacility?: string;
    dispatchPlan?: {
      teams?: string;
      equipment?: string;
      supplies?: string;
    };
    rationale?: string;
  }>;
  multiTemporalChange?: {
    hasComparison?: boolean;
    summary?: string;
    newlyFloodedZones?: string[];
    structuralChanges?: string[];
    newlyBlockedRoads?: string[];
  };
}

const ASSESSMENT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    scenarioSummary: { type: Type.STRING },
    detections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          objectClass: {
            type: Type.STRING,
            enum: [
              "person",
              "vehicle",
              "building",
              "road_blockage",
              "flood_zone",
            ],
          },
          confidence: { type: Type.NUMBER },
          bbox: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
          },
          damageLevel: {
            type: Type.STRING,
            enum: ["none", "moderate", "severe", "critical"],
          },
        },
        required: ["objectClass", "confidence", "bbox", "damageLevel"],
      },
    },
    facilities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          type: {
            type: Type.STRING,
            enum: ["hospital", "relief_camp", "fire_station", "helipad"],
          },
          lat: { type: Type.NUMBER },
          lng: { type: Type.NUMBER },
          status: {
            type: Type.STRING,
            enum: ["operational", "congested", "flooded"],
          },
        },
        required: ["name", "type", "lat", "lng", "status"],
      },
    },
    roads: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          lat1: { type: Type.NUMBER },
          lng1: { type: Type.NUMBER },
          lat2: { type: Type.NUMBER },
          lng2: { type: Type.NUMBER },
          status: {
            type: Type.STRING,
            enum: ["clear", "waterlogged", "blocked"],
          },
        },
        required: ["name", "lat1", "lng1", "lat2", "lng2", "status"],
      },
    },
    agents: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          agentName: {
            type: Type.STRING,
            enum: [
              "Vision & Multi-Temporal Interpreter",
              "Damage & Change Analyst",
              "Geospatial & Access Reasoner",
              "Priority & Triage Scorer",
              "Emergency Response Planner",
            ],
          },
          summary: { type: Type.STRING },
          keyFindings: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          latencyMs: { type: Type.NUMBER },
        },
        required: ["agentName", "summary", "keyFindings"],
      },
    },
    priorityZones: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          zoneId: { type: Type.STRING },
          name: { type: Type.STRING },
          district: { type: Type.STRING },
          lat: { type: Type.NUMBER },
          lng: { type: Type.NUMBER },
          urgencyScore: { type: Type.NUMBER },
          affectedPopulationEstimate: { type: Type.NUMBER },
          roadAccess: {
            type: Type.STRING,
            enum: ["clear", "partially_blocked", "cut_off"],
          },
          nearestFacility: { type: Type.STRING },
          dispatchPlan: {
            type: Type.OBJECT,
            properties: {
              teams: { type: Type.STRING },
              equipment: { type: Type.STRING },
              supplies: { type: Type.STRING },
            },
            required: ["teams", "equipment", "supplies"],
          },
          rationale: { type: Type.STRING },
        },
        required: [
          "zoneId",
          "name",
          "district",
          "lat",
          "lng",
          "urgencyScore",
          "affectedPopulationEstimate",
          "roadAccess",
          "nearestFacility",
          "dispatchPlan",
          "rationale",
        ],
      },
    },
    multiTemporalChange: {
      type: Type.OBJECT,
      properties: {
        hasComparison: { type: Type.BOOLEAN },
        summary: { type: Type.STRING },
        newlyFloodedZones: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        structuralChanges: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        newlyBlockedRoads: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
    },
  },
  required: [
    "scenarioSummary",
    "detections",
    "facilities",
    "roads",
    "agents",
    "priorityZones",
  ],
};

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function normalizeDetections(
  rawList: GeminiAssessmentPayload["detections"]
): RawDetectionInput[] {
  if (!Array.isArray(rawList)) {
    return [];
  }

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

    const rawBox = Array.isArray(item.bbox) ? item.bbox : [400, 400, 600, 600];
    const x1 = clamp(Number(rawBox[0]) || 0, 0, 1000);
    const y1 = clamp(Number(rawBox[1]) || 0, 0, 1000);
    const x2 = clamp(Number(rawBox[2]) || 0, 0, 1000);
    const y2 = clamp(Number(rawBox[3]) || 0, 0, 1000);

    const bbox: [number, number, number, number] = [
      Math.min(x1, x2),
      Math.min(y1, y2),
      Math.max(x1, x2),
      Math.max(y1, y2),
    ];

    const confidence = clamp(Number(item.confidence) || 0.75, 0, 1);

    normalized.push({
      id: sanitizeString(item.id, 32) || `det-${i + 1}`,
      objectClass,
      confidence,
      bbox,
      damageLevel,
    });
  }

  return normalized;
}

function normalizeFacilities(
  rawList: GeminiAssessmentPayload["facilities"],
  fallback: CriticalFacility[]
): CriticalFacility[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return fallback;
  }

  const validTypes = new Set([
    "hospital",
    "relief_camp",
    "fire_station",
    "helipad",
  ]);
  const validStatuses = new Set(["operational", "congested", "flooded"]);

  return rawList
    .filter((f) => f && typeof f.name === "string" && Number.isFinite(f.lat) && Number.isFinite(f.lng))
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

function normalizeRoads(
  rawList: GeminiAssessmentPayload["roads"],
  fallback: RoadSegment[]
): RoadSegment[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return fallback;
  }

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

function normalizeAgents(
  rawList: GeminiAssessmentPayload["agents"],
  elapsedMs: number
): AgentStepReport[] {
  const byName = new Map<string, NonNullable<GeminiAssessmentPayload["agents"]>[number]>();
  if (Array.isArray(rawList)) {
    for (const entry of rawList) {
      if (entry?.agentName) {
        byName.set(entry.agentName, entry);
      }
    }
  }

  const defaultLatency = Math.max(180, Math.round(elapsedMs / REQUIRED_AGENTS.length));

  return REQUIRED_AGENTS.map((agentName) => {
    const match = byName.get(agentName);
    const findings = Array.isArray(match?.keyFindings)
      ? match.keyFindings
          .map((item) => sanitizeString(item, 220))
          .filter(Boolean)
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

function normalizePriorityZones(
  rawList: GeminiAssessmentPayload["priorityZones"],
  telemetry: TelemetryInput
): PriorityZone[] {
  if (!Array.isArray(rawList)) {
    return [];
  }

  const validAccess = new Set(["clear", "partially_blocked", "cut_off"]);

  return rawList
    .filter((z) => z && typeof z.name === "string")
    .map((z, idx) => ({
      zoneId: sanitizeString(z.zoneId, 32) || `zone-${idx + 1}`,
      name: sanitizeString(z.name, 100) || `${telemetry.district} Zone ${idx + 1}`,
      district: sanitizeString(z.district, 60) || telemetry.district,
      lat: Number.isFinite(z.lat) ? Number(z.lat) : telemetry.droneLat,
      lng: Number.isFinite(z.lng) ? Number(z.lng) : telemetry.droneLng,
      urgencyScore: Math.round(clamp(Number(z.urgencyScore) || 50, 1, 100)),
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

function buildAssessmentPrompt(
  telemetry: TelemetryInput,
  regionLabel: string,
  facilities: CriticalFacility[],
  roads: RoadSegment[],
  hasPrimaryImage: boolean,
  hasBeforeImage: boolean,
  weather: WeatherSnapshot | null
): string {
  const weatherLine = weather
    ? `- Live Open-Meteo Weather: ${weather.conditionLabel}, temp=${weather.temperatureC}°C, rain=${weather.rainMm}mm, wind=${weather.windSpeedKmh}km/h (gusts ${weather.windGustsKmh}km/h)`
    : "- Live Open-Meteo Weather: Unavailable (rely on imagery & regional profile)";

  return [
    "You are the DisasterAI 5-Agent Assessment Orchestrator for Tamil Nadu, India (TNSDMA / NDRF / SDRF command support).",
    "Analyze the provided UAV telemetry, satellite source context, live weather, and attached imagery (if present) and return ONLY valid JSON matching the requested schema.",
    "",
    "Mission Telemetry & Context:",
    `- Region: ${regionLabel} (${telemetry.regionId})`,
    `- District: ${telemetry.district}, Tamil Nadu`,
    `- Scenario Type: ${telemetry.scenarioType}`,
    `- Satellite / EO Source: ${telemetry.satelliteSource}`,
    `- Drone GNSS: lat=${telemetry.droneLat}, lng=${telemetry.droneLng}, altitude=${telemetry.altitudeMeters}m`,
    `- Camera Attitude: pitch=${telemetry.pitchDeg}deg, yaw=${telemetry.yawDeg}deg, roll=${telemetry.rollDeg}deg`,
    `- Sensor: focalLength=${telemetry.focalLengthMm}mm, sensorWidth=${telemetry.sensorWidthMm}mm, resolution=${telemetry.imageWidthPx}x${telemetry.imageHeightPx}px`,
    `- Timestamp: ${telemetry.timestamp}`,
    weatherLine,
    `- Primary Disaster Media Attached: ${hasPrimaryImage ? "YES (analyze visual features directly)" : "NO (reason from telemetry, EO/SAR source, and regional hazard profile)"}`,
    `- Pre-Disaster Comparison Media Attached: ${hasBeforeImage ? "YES (perform multi-temporal change comparison)" : "NO"}`,
    "",
    "Known Tamil Nadu Baseline Facilities:",
    JSON.stringify(facilities),
    "",
    "Known Tamil Nadu Road Corridors:",
    JSON.stringify(roads),
    "",
    "Execute all 5 specialized agents in your structured response:",
    "1. Vision & Multi-Temporal Interpreter: Detect people, vehicles, buildings, road_blockage, and flood_zone with normalized [xMin, yMin, xMax, yMax] bounding boxes on a 0..1000 scale, confidence (0..1), and damageLevel (none|moderate|severe|critical).",
    "2. Damage & Change Analyst: Quantify structural damage, floodwater/surge progression, and pre/post-disaster changes.",
    "3. Geospatial & Access Reasoner: Update status of Tamil Nadu critical facilities (operational|congested|flooded) and road corridors (clear|waterlogged|blocked).",
    "4. Priority & Triage Scorer: Rank affected priorityZones with urgencyScore (1..100), affectedPopulationEstimate, roadAccess, and nearestFacility.",
    "5. Emergency Response Planner: Provide concrete NDRF (e.g., 4th Bn Arakkonam), TN SDRF, and TNSDMA dispatch plans (teams, equipment, supplies).",
  ].join("\n");
}

async function fileToInlinePart(file: File) {
  const arrayBuffer = await file.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  return {
    inlineData: {
      data: base64,
      mimeType: file.type,
    },
  };
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  if (!apiKey || apiKey === "your_google_ai_studio_key") {
    return NextResponse.json(
      {
        error:
          "Server configuration error: GEMINI_API_KEY is missing or unconfigured.",
      },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid multipart/form-data." },
      { status: 400 }
    );
  }

  const telemetryRaw = formData.get("telemetry");
  if (typeof telemetryRaw !== "string") {
    return NextResponse.json(
      { error: "Missing telemetry JSON field in form-data." },
      { status: 400 }
    );
  }

  let parsedTelemetryJson: unknown;
  try {
    parsedTelemetryJson = JSON.parse(telemetryRaw);
  } catch {
    return NextResponse.json(
      { error: "Telemetry field contains invalid JSON." },
      { status: 400 }
    );
  }

  const telemetryValidation = validateTelemetry(parsedTelemetryJson);
  if (!telemetryValidation.ok) {
    return NextResponse.json(
      { error: telemetryValidation.error },
      { status: 400 }
    );
  }
  const telemetry = telemetryValidation.data;

  const primaryEntry =
    formData.get("primaryImage") ?? formData.get("image") ?? null;
  const beforeEntry =
    formData.get("beforeImage") ?? formData.get("comparisonImage") ?? null;

  const primaryFile = primaryEntry instanceof File && primaryEntry.size > 0 ? primaryEntry : null;
  const beforeFile = beforeEntry instanceof File && beforeEntry.size > 0 ? beforeEntry : null;

  if (!primaryFile) {
    return NextResponse.json(
      {
        error:
          "A primary disaster image or extracted video frame is required for live multimodal assessment.",
      },
      { status: 400 }
    );
  }

  {
    const check = validateUploadFile({
      type: primaryFile.type,
      size: primaryFile.size,
      name: primaryFile.name,
    });
    if (!check.ok) {
      return NextResponse.json(
        { error: `Primary media rejected: ${check.error}` },
        { status: 400 }
      );
    }
  }

  if (beforeFile) {
    const check = validateUploadFile({
      type: beforeFile.type,
      size: beforeFile.size,
      name: beforeFile.name,
    });
    if (!check.ok) {
      return NextResponse.json(
        { error: `Comparison media rejected: ${check.error}` },
        { status: 400 }
      );
    }
  }

  let weather: WeatherSnapshot | null = null;
  const weatherRaw = formData.get("weather");
  if (typeof weatherRaw === "string" && weatherRaw.trim()) {
    try {
      weather = JSON.parse(weatherRaw) as WeatherSnapshot;
    } catch {
      weather = null;
    }
  }
  if (!weather) {
    weather = await fetchOpenMeteoWeather(telemetry.droneLat, telemetry.droneLng);
  }

  const profile = getRegionalProfile(telemetry.regionId, telemetry);
  const prompt = buildAssessmentPrompt(
    telemetry,
    profile.regionLabel,
    profile.facilities,
    profile.roads,
    Boolean(primaryFile),
    Boolean(beforeFile),
    weather
  );

  const parts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [{ text: prompt }];

  if (primaryFile) {
    parts.push(await fileToInlinePart(primaryFile));
  }
  if (beforeFile) {
    parts.push(await fileToInlinePart(beforeFile));
  }

  const startedAt = Date.now();
  let responseText: string | undefined;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: ASSESSMENT_RESPONSE_SCHEMA,
      },
    });
    responseText = response.text;
  } catch (err) {
    return NextResponse.json(
      {
        error: safeErrorMessage(
          err,
          "Upstream Gemini assessment request failed. Verify API connectivity and model availability."
        ),
      },
      { status: 502 }
    );
  }

  if (!responseText) {
    return NextResponse.json(
      { error: "Upstream Gemini service returned an empty assessment response." },
      { status: 502 }
    );
  }

  let geminiPayload: GeminiAssessmentPayload;
  try {
    geminiPayload = JSON.parse(responseText) as GeminiAssessmentPayload;
  } catch {
    return NextResponse.json(
      { error: "Upstream Gemini service returned malformed JSON output." },
      { status: 502 }
    );
  }

  const elapsedMs = Date.now() - startedAt;
  const missionId = `TN-${telemetry.district
    .slice(0, 3)
    .toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

  const rawDetections = normalizeDetections(geminiPayload.detections);
  const georeferenced = projectDetectionsToGround(rawDetections, telemetry);

  const facilities = normalizeFacilities(
    geminiPayload.facilities,
    profile.facilities
  );
  const roads = normalizeRoads(geminiPayload.roads, profile.roads);
  const agents = normalizeAgents(geminiPayload.agents, elapsedMs);
  const priorityZones = normalizePriorityZones(
    geminiPayload.priorityZones,
    telemetry
  );

  const rawMt = geminiPayload.multiTemporalChange;
  const multiTemporalChange: MultiTemporalChangeReport | undefined = beforeFile
    ? {
        hasComparison: true,
        summary:
          sanitizeString(rawMt?.summary, 400) ||
          "Pre-disaster vs. post-disaster multi-temporal comparison completed.",
        newlyFloodedZones: Array.isArray(rawMt?.newlyFloodedZones)
          ? rawMt.newlyFloodedZones.map((s) => sanitizeString(s, 180)).filter(Boolean)
          : [],
        structuralChanges: Array.isArray(rawMt?.structuralChanges)
          ? rawMt.structuralChanges.map((s) => sanitizeString(s, 180)).filter(Boolean)
          : [],
        newlyBlockedRoads: Array.isArray(rawMt?.newlyBlockedRoads)
          ? rawMt.newlyBlockedRoads.map((s) => sanitizeString(s, 180)).filter(Boolean)
          : [],
      }
    : undefined;

  const result: AssessmentResult = {
    missionId,
    regionLabel: profile.regionLabel,
    district: telemetry.district,
    timestamp: telemetry.timestamp,
    scenarioSummary:
      sanitizeString(geminiPayload.scenarioSummary, 500) ||
      `${telemetry.scenarioType.toUpperCase()} assessment completed for ${profile.regionLabel}.`,
    objects: georeferenced.objects,
    meanPositionalErrorMeters: georeferenced.meanPositionalErrorMeters,
    passes10mTarget: georeferenced.passes10mTarget,
    facilities,
    roads,
    agents,
    priorityZones,
    multiTemporalChange,
    geoJsonFeatureCollection: buildGeoJson(
      georeferenced.objects,
      missionId,
      telemetry.district
    ),
    csvContent: buildCsv(georeferenced.objects),
  };

  return NextResponse.json(result, { status: 200 });
}
