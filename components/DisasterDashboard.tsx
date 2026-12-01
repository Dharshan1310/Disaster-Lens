"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Eye, Map as MapIcon, ShieldCheck, UploadCloud } from "lucide-react";
import { AgentPipelineView } from "@/components/AgentPipelineView";
import { DashboardHeader } from "@/components/DashboardHeader";
import type { QuickLocationChip } from "@/components/LeafletTacticalMap";
import { MissionIntakeForm } from "@/components/MissionIntakeForm";
import { ResponsePlanView } from "@/components/ResponsePlanView";
import { TacticalMap } from "@/components/TacticalMap";
import { VisionOverlay } from "@/components/VisionOverlay";
import {
  compressDisasterMedia,
  formatBytes,
  type CompressedMediaResult,
} from "@/lib/imageCompression";
import { REGION_PRESETS } from "@/lib/presets";
import { fetchOpenMeteoWeather } from "@/lib/weather";
import type {
  AssessmentResult,
  RegionId,
  TelemetryInput,
  WeatherSnapshot,
} from "@/types/disaster";

type DeliverableTabId = "vision" | "map" | "agents" | "response";

const TABS: Array<{
  id: DeliverableTabId;
  label: string;
  icon: typeof Eye;
}> = [
  { id: "vision", label: "Annotated Vision & Georef", icon: Eye },
  { id: "map", label: "Tamil Nadu Geospatial Map", icon: MapIcon },
  { id: "agents", label: "5-Agent Reasoning Pipeline", icon: Bot },
  { id: "response", label: "Response Plan & Exports", icon: ShieldCheck },
];

/** Main accessible DisasterAI command dashboard orchestrating intake and 4 deliverable views. */
export function DisasterDashboard() {
  const initialPreset = REGION_PRESETS[0];

  const [telemetry, setTelemetry] = useState<Omit<TelemetryInput, "timestamp">>(
    initialPreset.telemetry
  );
  const [primaryMedia, setPrimaryMedia] =
    useState<CompressedMediaResult | null>(null);
  const [beforeMedia, setBeforeMedia] =
    useState<CompressedMediaResult | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<DeliverableTabId>("map");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Ready. Select a Tamil Nadu location, upload a UAV/Satellite photo or video, and click Run Live Multi-Agent Assessment."
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    let cancelled = false;
    setWeatherLoading(true);
    void fetchOpenMeteoWeather(telemetry.droneLat, telemetry.droneLng).then(
      (snapshot) => {
        if (!cancelled) {
          setWeather(snapshot);
          setWeatherLoading(false);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [telemetry.droneLat, telemetry.droneLng]);

  const handlePresetChange = (regionId: RegionId) => {
    const preset = REGION_PRESETS.find((p) => p.id === regionId);
    if (!preset) return;
    setTelemetry(preset.telemetry);
    setStatusMessage(`Loaded ${preset.label}: ${preset.description}.`);
  };

  const handleQuickLocation = (chip: QuickLocationChip) => {
    const preset =
      REGION_PRESETS.find((p) => p.id === chip.regionId) ?? initialPreset;
    setTelemetry({
      ...preset.telemetry,
      regionId: chip.regionId,
      district: chip.district,
      droneLat: chip.lat,
      droneLng: chip.lng,
    });
    setStatusMessage(
      `Selected ${chip.label} (${chip.lat.toFixed(4)}, ${chip.lng.toFixed(4)}).`
    );
  };

  const handleMediaSelection = async (
    file: File | undefined,
    kind: "primary" | "before"
  ) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(
      file.type.startsWith("video/")
        ? "Extracting representative video frame for live Gemini analysis..."
        : `Optimizing ${kind} image on client canvas...`
    );

    try {
      const result = await compressDisasterMedia(file);
      if (kind === "primary") {
        setPrimaryMedia(result);
        setAssessment(null);
        if (result.width > 0 && result.height > 0) {
          setTelemetry((prev) => ({
            ...prev,
            imageWidthPx: result.width,
            imageHeightPx: result.height,
          }));
        }
      } else {
        setBeforeMedia(result);
      }

      const ratioNote = result.isVideo
        ? `extracted ${result.width}x${result.height} frame (${formatBytes(result.compressedBytes)}) from ${result.originalName}`
        : result.wasCompressed
        ? `compressed ${formatBytes(result.originalBytes)} -> ${formatBytes(result.compressedBytes)}`
        : `${formatBytes(result.originalBytes)} ready`;

      setStatusMessage(
        `${kind === "primary" ? "Primary" : "Pre-disaster"} media ready (${ratioNote}).`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to process selected media file.";
      setErrorMessage(msg);
      setStatusMessage(msg);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!primaryMedia) {
      const msg =
        "Please upload a UAV, drone, or satellite image or video first before running live assessment.";
      setErrorMessage(msg);
      setStatusMessage(msg);
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(
      "Running live 5-Agent Gemini assessment, Open-Meteo weather fusion & UAV georeferencing..."
    );

    try {
      const payload: TelemetryInput = {
        ...telemetry,
        timestamp: new Date().toISOString(),
      };

      const formData = new FormData();
      formData.append("telemetry", JSON.stringify(payload));
      formData.append("primaryImage", primaryMedia.file);
      if (weather) formData.append("weather", JSON.stringify(weather));
      if (beforeMedia) formData.append("beforeImage", beforeMedia.file);

      const response = await fetch("/api/assess", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof data?.error === "string"
            ? data.error
            : `Assessment failed with HTTP ${response.status}`
        );
      }

      const result = data as AssessmentResult;
      setAssessment(result);
      setActiveTab("vision");
      setStatusMessage(
        `Mission ${result.missionId} completed: ${result.objects.length} live detections georeferenced (mean error ${result.meanPositionalErrorMeters.toFixed(2)} m).`
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Assessment request failed.";
      setErrorMessage(message);
      setStatusMessage(`Assessment error: ${message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    if (e.key === "ArrowLeft")
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (e.key === "Home") nextIndex = 0;
    if (e.key === "End") nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="min-h-screen bg-[#060b14] text-slate-100">
      <DashboardHeader
        district={telemetry.district}
        weather={weather}
        weatherLoading={weatherLoading}
      />

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div
          role="status"
          aria-live="polite"
          className={`mb-6 rounded-xl border px-4 py-3 text-sm ${
            errorMessage
              ? "border-rose-500/60 bg-rose-950/50 text-rose-200"
              : "border-slate-700 bg-slate-900/90 text-slate-200"
          }`}
        >
          <span className="font-semibold text-sky-300">System Status: </span>
          {statusMessage}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <MissionIntakeForm
            telemetry={telemetry}
            primaryMedia={primaryMedia}
            beforeMedia={beforeMedia}
            isSubmitting={isSubmitting}
            onPresetChange={handlePresetChange}
            onDistrictChange={(district) =>
              setTelemetry((prev) => ({ ...prev, district }))
            }
            onScenarioChange={(scenarioType) =>
              setTelemetry((prev) => ({ ...prev, scenarioType }))
            }
            onNumericChange={(field, rawValue) => {
              const parsed = Number(rawValue);
              if (!Number.isNaN(parsed)) {
                setTelemetry((prev) => ({ ...prev, [field]: parsed }));
              }
            }}
            onSatelliteChange={(satelliteSource) =>
              setTelemetry((prev) => ({ ...prev, satelliteSource }))
            }
            onMediaSelect={(file, kind) => void handleMediaSelection(file, kind)}
            onClearPrimary={() => {
              setPrimaryMedia(null);
              setAssessment(null);
            }}
            onSubmit={handleSubmit}
          />

          <section
            aria-labelledby="deliverables-heading"
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-8"
          >
            <h2 id="deliverables-heading" className="sr-only">
              Assessment Deliverables
            </h2>

            <nav aria-label="Deliverable views" className="mb-5">
              <div
                role="tablist"
                aria-label="DisasterAI Deliverable Views"
                className="flex flex-wrap gap-2 border-b border-slate-800 pb-3"
              >
                {TABS.map((tab, idx) => {
                  const Icon = tab.icon;
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls={`panel-${tab.id}`}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                        isSelected
                          ? "bg-sky-500 text-slate-950"
                          : "bg-slate-950/70 text-slate-300 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </nav>

            <div
              id="panel-map"
              role="tabpanel"
              aria-labelledby="tab-map"
              hidden={activeTab !== "map"}
            >
              {activeTab === "map" && (
                <TacticalMap
                  assessment={assessment}
                  droneLat={telemetry.droneLat}
                  droneLng={telemetry.droneLng}
                  district={telemetry.district}
                  onSelectCoordinates={(droneLat, droneLng) => {
                    setTelemetry((prev) => ({ ...prev, droneLat, droneLng }));
                    setStatusMessage(
                      `Updated UAV coordinates from map: ${droneLat.toFixed(5)}, ${droneLng.toFixed(5)}.`
                    );
                  }}
                  onSelectQuickLocation={handleQuickLocation}
                />
              )}
            </div>

            {!assessment ? (
              activeTab !== "map" && (
                <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-8 text-center">
                  <UploadCloud
                    className="mb-3 h-10 w-10 text-sky-400"
                    aria-hidden="true"
                  />
                  <h3 className="text-base font-semibold text-white">
                    Upload Media to Begin Live Assessment
                  </h3>
                  <p className="mt-2 max-w-md text-sm text-slate-300">
                    No synthetic detections are pre-loaded. Upload a real UAV,
                    drone, or satellite photo or video on the left and click{" "}
                    <strong className="text-sky-300">
                      Run Live Multi-Agent Assessment
                    </strong>{" "}
                    to execute live Gemini 5-agent analysis and &le;10m
                    georeferencing.
                  </p>
                </div>
              )
            ) : (
              <>
                <div
                  id="panel-vision"
                  role="tabpanel"
                  aria-labelledby="tab-vision"
                  hidden={activeTab !== "vision"}
                >
                  {activeTab === "vision" && (
                    <VisionOverlay
                      assessment={assessment}
                      primaryPreviewUrl={primaryMedia?.previewUrl ?? null}
                      videoUrl={primaryMedia?.videoUrl ?? null}
                      isVideo={Boolean(primaryMedia?.isVideo)}
                      beforePreviewUrl={beforeMedia?.previewUrl ?? null}
                    />
                  )}
                </div>

                <div
                  id="panel-agents"
                  role="tabpanel"
                  aria-labelledby="tab-agents"
                  hidden={activeTab !== "agents"}
                >
                  {activeTab === "agents" && (
                    <AgentPipelineView
                      agents={assessment.agents}
                      scenarioSummary={assessment.scenarioSummary}
                    />
                  )}
                </div>

                <div
                  id="panel-response"
                  role="tabpanel"
                  aria-labelledby="tab-response"
                  hidden={activeTab !== "response"}
                >
                  {activeTab === "response" && (
                    <ResponsePlanView assessment={assessment} />
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
