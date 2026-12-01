import type {
  CriticalFacility,
  RoadSegment,
  TelemetryInput,
  WeatherSnapshot,
} from "@/types/disaster";

/**
 * Builds the structured 5-agent orchestrator prompt combining Tamil Nadu UAV
 * telemetry, EO/SAR source metadata, live Open-Meteo weather, and attached imagery.
 */
export function buildAssessmentPrompt(
  telemetry: TelemetryInput,
  regionLabel: string,
  facilities: CriticalFacility[],
  roads: RoadSegment[],
  hasBeforeImage: boolean,
  weather: WeatherSnapshot | null
): string {
  const weatherLine = weather
    ? `- Live Open-Meteo Weather: ${weather.conditionLabel}, temp=${weather.temperatureC}C, rain=${weather.rainMm}mm, wind=${weather.windSpeedKmh}km/h (gusts ${weather.windGustsKmh}km/h)`
    : "- Live Open-Meteo Weather: Unavailable (rely on imagery & regional profile)";

  return [
    "You are the DisasterAI 5-Agent Assessment Orchestrator for Tamil Nadu, India (TNSDMA / NDRF / SDRF command support).",
    "Analyze the attached disaster image/frame, optional pre-disaster comparison image, UAV telemetry, EO/SAR source metadata, and live weather. Return ONLY valid JSON matching the requested schema.",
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
    "- Primary Disaster Media Attached: YES (detect visible objects directly in the attached frame)",
    `- Pre-Disaster Comparison Media Attached: ${hasBeforeImage ? "YES (populate multiTemporalChange with newly flooded zones, structural changes, and newly blocked roads)" : "NO"}`,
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
