import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  normalizeAgents,
  normalizeDetections,
  normalizeFacilities,
  normalizeMultiTemporalChange,
  normalizePriorityZones,
  normalizeRoads,
} from "@/lib/assess/normalizer";
import { buildAssessmentPrompt } from "@/lib/assess/prompt";
import {
  ASSESSMENT_RESPONSE_SCHEMA,
  type GeminiAssessmentPayload,
} from "@/lib/assess/schema";
import {
  buildCsv,
  buildGeoJson,
  getRegionalProfile,
  projectDetectionsToGround,
} from "@/lib/georeferencing";
import {
  safeErrorMessage,
  sanitizeString,
  validateTelemetry,
  validateUploadFile,
} from "@/lib/validation";
import { fetchOpenMeteoWeather } from "@/lib/weather";
import type { AssessmentResult, WeatherSnapshot } from "@/types/disaster";

export const runtime = "nodejs";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const PLACEHOLDER_API_KEY = "your_google_ai_studio_key";
const GEMINI_TEMPERATURE = 0.2;

async function fileToInlinePart(file: File) {
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  return { inlineData: { data: base64, mimeType: file.type } };
}

function validateMediaEntry(entry: FormDataEntryValue | null, label: string) {
  const file = entry instanceof File && entry.size > 0 ? entry : null;
  if (!file) return { file: null, error: null };

  const check = validateUploadFile({
    type: file.type,
    size: file.size,
    name: file.name,
  });
  if (!check.ok) {
    return { file: null, error: `${label} rejected: ${check.error}` };
  }
  return { file, error: null };
}

/**
 * POST /api/assess
 * Executes live 5-agent Gemini multimodal disaster assessment, Open-Meteo
 * weather fusion, and pinhole UAV georeferencing for Tamil Nadu sectors.
 */
export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  if (!apiKey || apiKey === PLACEHOLDER_API_KEY) {
    return NextResponse.json(
      { error: "Server configuration error: GEMINI_API_KEY is missing or unconfigured." },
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

  const telemetryResult = validateTelemetry(parsedTelemetryJson);
  if (!telemetryResult.ok) {
    return NextResponse.json({ error: telemetryResult.error }, { status: 400 });
  }
  const telemetry = telemetryResult.data;

  const primaryCheck = validateMediaEntry(
    formData.get("primaryImage") ?? formData.get("image"),
    "Primary media"
  );
  if (primaryCheck.error) {
    return NextResponse.json({ error: primaryCheck.error }, { status: 400 });
  }
  if (!primaryCheck.file) {
    return NextResponse.json(
      { error: "A primary disaster image or extracted video frame is required for live multimodal assessment." },
      { status: 400 }
    );
  }

  const beforeCheck = validateMediaEntry(
    formData.get("beforeImage") ?? formData.get("comparisonImage"),
    "Comparison media"
  );
  if (beforeCheck.error) {
    return NextResponse.json({ error: beforeCheck.error }, { status: 400 });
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
    Boolean(beforeCheck.file),
    weather
  );

  const parts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [{ text: prompt }, await fileToInlinePart(primaryCheck.file)];
  if (beforeCheck.file) {
    parts.push(await fileToInlinePart(beforeCheck.file));
  }

  const startedAt = Date.now();
  let responseText: string | undefined;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        temperature: GEMINI_TEMPERATURE,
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
    facilities: normalizeFacilities(geminiPayload.facilities, profile.facilities),
    roads: normalizeRoads(geminiPayload.roads, profile.roads),
    agents: normalizeAgents(geminiPayload.agents, elapsedMs),
    priorityZones: normalizePriorityZones(geminiPayload.priorityZones, telemetry),
    multiTemporalChange: normalizeMultiTemporalChange(
      geminiPayload.multiTemporalChange,
      Boolean(beforeCheck.file)
    ),
    geoJsonFeatureCollection: buildGeoJson(
      georeferenced.objects,
      missionId,
      telemetry.district,
      telemetry.timestamp
    ),
    csvContent: buildCsv(georeferenced.objects, telemetry.timestamp),
  };

  return NextResponse.json(result, { status: 200 });
}
