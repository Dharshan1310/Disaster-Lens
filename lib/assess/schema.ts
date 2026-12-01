import { Type } from "@google/genai";

/** Raw structured JSON payload returned by Gemini multimodal inference. */
export interface GeminiAssessmentPayload {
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

/** Strict Gemini JSON response schema covering all 5 agents and change detection. */
export const ASSESSMENT_RESPONSE_SCHEMA = {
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
          bbox: { type: Type.ARRAY, items: { type: Type.NUMBER } },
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
          keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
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
        newlyFloodedZones: { type: Type.ARRAY, items: { type: Type.STRING } },
        structuralChanges: { type: Type.ARRAY, items: { type: Type.STRING } },
        newlyBlockedRoads: { type: Type.ARRAY, items: { type: Type.STRING } },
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
