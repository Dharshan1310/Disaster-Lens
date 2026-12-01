"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Bot,
  ChevronDown,
  CloudRain,
  Eye,
  Loader2,
  Map as MapIcon,
  Radio,
  ShieldCheck,
  UploadCloud,
  Wind,
} from "lucide-react";
import { AgentPipelineView } from "@/components/AgentPipelineView";
import type { QuickLocationChip } from "@/components/LeafletTacticalMap";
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
  SatelliteSource,
  ScenarioType,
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
    "Ready. Choose a Tamil Nadu location or click the map, review the aerial frame, and click Analyze Disaster & Plan Rescue."
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activePreset =
    REGION_PRESETS.find((p) => p.id === telemetry.regionId) ?? initialPreset;
  const effectivePreviewUrl =
    primaryMedia?.previewUrl ?? activePreset.sampleImageUrl;

  // Fetch live Open-Meteo weather whenever coordinates change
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

  const handleMapCoordinatePick = (lat: number, lng: number) => {
    setTelemetry((prev) => ({
      ...prev,
      droneLat: lat,
      droneLng: lng,
    }));
    setStatusMessage(
      `Updated UAV coordinates from map: ${lat.toFixed(5)}, ${lng.toFixed(5)}.`
    );
  };

  const updateNumericField = (
    field: keyof Omit<TelemetryInput, "timestamp">,
    rawValue: string
  ) => {
    const parsed = Number(rawValue);
    if (!Number.isNaN(parsed)) {
      setTelemetry((prev) => ({ ...prev, [field]: parsed }));
    }
  };

  const handleMediaSelection = async (
    file: File | undefined,
    kind: "primary" | "before"
  ) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(`Optimizing ${kind} media on client canvas...`);

    try {
      const result = await compressDisasterMedia(file);
      if (kind === "primary") {
        setPrimaryMedia(result);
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

      const ratioNote = result.wasCompressed
        ? `compressed ${formatBytes(result.originalBytes)} -> ${formatBytes(result.compressedBytes)}`
        : `${formatBytes(result.originalBytes)} ready`;
      setStatusMessage(
        `${kind === "primary" ? "Primary" : "Pre-disaster"} media ready (${ratioNote}).`
      );
    } catch {
      setErrorMessage("Failed to process selected media file.");
      setStatusMessage("Media optimization failed.");
    }
  };

  const loadSampleAsFile = async (sampleUrl: string): Promise<File | null> => {
    try {
      const res = await fetch(sampleUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      const rawFile = new File([blob], "tn-aerial-sample.png", {
        type: blob.type || "image/png",
      });
      const compressed = await compressDisasterMedia(rawFile);
      return compressed.file;
    } catch {
      return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    setStatusMessage(
      "Running 5-Agent Gemini assessment, Open-Meteo weather fusion & UAV georeferencing..."
    );

    try {
      const payload: TelemetryInput = {
        ...telemetry,
        timestamp: new Date().toISOString(),
      };

      const formData = new FormData();
      formData.append("telemetry", JSON.stringify(payload));
      if (weather) {
        formData.append("weather", JSON.stringify(weather));
      }

      if (primaryMedia) {
        formData.append("primaryImage", primaryMedia.file);
      } else {
        const sampleFile = await loadSampleAsFile(activePreset.sampleImageUrl);
        if (sampleFile) {
          formData.append("primaryImage", sampleFile);
        }
      }

      if (beforeMedia) {
        formData.append("beforeImage", beforeMedia.file);
      }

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
        `Mission ${result.missionId} completed: ${result.objects.length} detections georeferenced (mean error ${result.meanPositionalErrorMeters.toFixed(2)} m).`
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
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400 ring-1 ring-sky-500/40">
              <Radio className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                DisasterAI &mdash; Tamil Nadu Command &amp; Georeferencing
              </h1>
              <p className="text-xs text-slate-300">
                Agentic UAV + EO/SAR Assessment for TNSDMA, NDRF &amp; TN SDRF
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Open-Meteo Weather Badge */}
            <div
              className="flex items-center gap-2 rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-200"
              aria-live="polite"
            >
              <CloudRain className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              {weatherLoading ? (
                <span>Fetching live TN weather...</span>
              ) : weather ? (
                <span>
                  {telemetry.district}: {weather.conditionLabel} &bull;{" "}
                  {weather.temperatureC}&deg;C &bull; Rain {weather.rainMm}mm &bull;{" "}
                  <Wind className="inline h-3 w-3" aria-hidden="true" />{" "}
                  {weather.windSpeedKmh} km/h
                </span>
              ) : (
                <span>Live weather unavailable</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              Target: &le; 10.0 m
            </div>
          </div>
        </div>
      </header>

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
          {/* 3-Step Everyday-Usable Intake Panel */}
          <section
            aria-labelledby="intake-heading"
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-4"
          >
            <h2 id="intake-heading" className="text-base font-bold text-white">
              Mission Setup (3 Steps)
            </h2>

            <form onSubmit={handleSubmit} className="mt-4 space-y-5">
              {/* STEP 1 */}
              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Step 1: Select Tamil Nadu Location &amp; Scenario
                </p>

                <div>
                  <label
                    htmlFor="region-preset"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Tamil Nadu Basin / Sector
                  </label>
                  <select
                    id="region-preset"
                    value={telemetry.regionId}
                    onChange={(e) =>
                      handlePresetChange(e.target.value as RegionId)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  >
                    {REGION_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="district-input"
                      className="block text-xs font-medium text-slate-300"
                    >
                      District
                    </label>
                    <input
                      id="district-input"
                      type="text"
                      required
                      value={telemetry.district}
                      onChange={(e) =>
                        setTelemetry((prev) => ({
                          ...prev,
                          district: e.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="scenario-select"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Scenario
                    </label>
                    <select
                      id="scenario-select"
                      value={telemetry.scenarioType}
                      onChange={(e) =>
                        setTelemetry((prev) => ({
                          ...prev,
                          scenarioType: e.target.value as ScenarioType,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
                    >
                      <option value="flood">Flood</option>
                      <option value="cyclone">Cyclone</option>
                      <option value="landslide">Landslide</option>
                    </select>
                  </div>
                </div>

                <p className="font-mono text-[11px] text-slate-400">
                  Coords: {telemetry.droneLat.toFixed(4)}&deg;N,{" "}
                  {telemetry.droneLng.toFixed(4)}&deg;E (or click map)
                </p>
              </div>

              {/* STEP 2 */}
              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Step 2: Upload Drone / Satellite Photo
                </p>

                <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
                  <img
                    src={effectivePreviewUrl}
                    alt={
                      primaryMedia
                        ? "Uploaded disaster aerial frame"
                        : activePreset.sampleCaption
                    }
                    className="h-32 w-full object-cover"
                  />
                  <div className="flex items-center justify-between bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-slate-300">
                    <span>
                      {primaryMedia
                        ? `Custom: ${primaryMedia.file.name}`
                        : `Sample: ${activePreset.sampleCaption}`}
                    </span>
                    {primaryMedia && (
                      <button
                        type="button"
                        onClick={() => setPrimaryMedia(null)}
                        className="font-semibold text-sky-400 hover:underline"
                      >
                        Reset to sample
                      </button>
                    )}
                  </div>
                </div>

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleMediaSelection(
                      e.dataTransfer.files?.[0],
                      "primary"
                    );
                  }}
                  className="rounded-lg border border-dashed border-slate-600 bg-slate-950/80 p-3 text-center"
                >
                  <label
                    htmlFor="primary-media-upload"
                    className="flex cursor-pointer flex-col items-center gap-1"
                  >
                    <UploadCloud
                      className="h-5 w-5 text-sky-400"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-white">
                      Upload custom photo / video
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Auto-compressed &le;1024px JPEG (0.8 quality)
                    </span>
                  </label>
                  <input
                    id="primary-media-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    onChange={(e) =>
                      void handleMediaSelection(e.target.files?.[0], "primary")
                    }
                    className="sr-only"
                  />
                </div>

                <div>
                  <label
                    htmlFor="before-media-upload"
                    className="block text-[11px] font-medium text-slate-300"
                  >
                    Optional Pre-Disaster Comparison Photo
                  </label>
                  <input
                    id="before-media-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                      void handleMediaSelection(e.target.files?.[0], "before")
                    }
                    className="mt-1 block w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-slate-800 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
                  />
                  {beforeMedia && (
                    <p className="mt-1 text-[11px] text-emerald-300">
                      Baseline ready: {formatBytes(beforeMedia.compressedBytes)}
                    </p>
                  )}
                </div>
              </div>

              {/* Collapsible Advanced Camera & GNSS Calibration */}
              <details className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-slate-300 hover:text-white">
                  <span>Advanced Camera &amp; GNSS Calibration</span>
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </summary>

                <div className="mt-3 space-y-3 border-t border-slate-800 pt-3">
                  <div>
                    <label
                      htmlFor="satellite-select"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Satellite / EO Source
                    </label>
                    <select
                      id="satellite-select"
                      value={telemetry.satelliteSource}
                      onChange={(e) =>
                        setTelemetry((prev) => ({
                          ...prev,
                          satelliteSource: e.target.value as SatelliteSource,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="ISRO Bhuvan / CartoSAT">
                        ISRO Bhuvan / CartoSAT
                      </option>
                      <option value="Sentinel-1 SAR">Sentinel-1 SAR</option>
                      <option value="Sentinel-2 Optical">
                        Sentinel-2 Optical
                      </option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="drone-lat"
                        className="block text-[11px] text-slate-300"
                      >
                        Drone Lat
                      </label>
                      <input
                        id="drone-lat"
                        type="number"
                        step="0.0001"
                        value={telemetry.droneLat}
                        onChange={(e) =>
                          updateNumericField("droneLat", e.target.value)
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="drone-lng"
                        className="block text-[11px] text-slate-300"
                      >
                        Drone Lng
                      </label>
                      <input
                        id="drone-lng"
                        type="number"
                        step="0.0001"
                        value={telemetry.droneLng}
                        onChange={(e) =>
                          updateNumericField("droneLng", e.target.value)
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="altitude-m"
                        className="block text-[11px] text-slate-300"
                      >
                        Altitude (m)
                      </label>
                      <input
                        id="altitude-m"
                        type="number"
                        min={5}
                        max={5000}
                        value={telemetry.altitudeMeters}
                        onChange={(e) =>
                          updateNumericField("altitudeMeters", e.target.value)
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="yaw-deg"
                        className="block text-[11px] text-slate-300"
                      >
                        Yaw (&deg;)
                      </label>
                      <input
                        id="yaw-deg"
                        type="number"
                        value={telemetry.yawDeg}
                        onChange={(e) =>
                          updateNumericField("yawDeg", e.target.value)
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pitch-deg"
                        className="block text-[11px] text-slate-300"
                      >
                        Pitch (&deg;)
                      </label>
                      <input
                        id="pitch-deg"
                        type="number"
                        value={telemetry.pitchDeg}
                        onChange={(e) =>
                          updateNumericField("pitchDeg", e.target.value)
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="focal-mm"
                        className="block text-[11px] text-slate-300"
                      >
                        Focal Length (mm)
                      </label>
                      <input
                        id="focal-mm"
                        type="number"
                        step="0.1"
                        value={telemetry.focalLengthMm}
                        onChange={(e) =>
                          updateNumericField("focalLengthMm", e.target.value)
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="sensor-mm"
                        className="block text-[11px] text-slate-300"
                      >
                        Sensor Width (mm)
                      </label>
                      <input
                        id="sensor-mm"
                        type="number"
                        step="0.1"
                        value={telemetry.sensorWidthMm}
                        onChange={(e) =>
                          updateNumericField("sensorWidthMm", e.target.value)
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="roll-deg"
                        className="block text-[11px] text-slate-300"
                      >
                        Roll (&deg;)
                      </label>
                      <input
                        id="roll-deg"
                        type="number"
                        value={telemetry.rollDeg}
                        onChange={(e) =>
                          updateNumericField("rollDeg", e.target.value)
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              </details>

              {/* STEP 3 */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Analyzing Disaster &amp; Planning Rescue...
                  </>
                ) : (
                  "Step 3: Analyze Disaster & Plan Rescue"
                )}
              </button>
            </form>
          </section>

          {/* 4 Synchronized Deliverable Views */}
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
                  onSelectCoordinates={handleMapCoordinatePick}
                  onSelectQuickLocation={handleQuickLocation}
                />
              )}
            </div>

            {!assessment ? (
              activeTab !== "map" && (
                <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60">
                  <img
                    src={effectivePreviewUrl}
                    alt={activePreset.sampleCaption}
                    className="max-h-[360px] w-full object-cover"
                  />
                  <div className="p-5 text-center">
                    <h3 className="text-base font-semibold text-white">
                      Aerial Frame Ready: {activePreset.label}
                    </h3>
                    <p className="mt-1 text-sm text-slate-300">
                      Click{" "}
                      <strong className="text-sky-300">
                        Step 3: Analyze Disaster &amp; Plan Rescue
                      </strong>{" "}
                      to detect objects, georeference coordinates (&le;10m
                      target), and generate NDRF/TNSDMA dispatch plans.
                    </p>
                  </div>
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
                      primaryPreviewUrl={effectivePreviewUrl}
                      isVideo={Boolean(
                        primaryMedia?.file.type.startsWith("video/")
                      )}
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
