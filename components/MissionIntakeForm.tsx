"use client";

import { Loader2, UploadCloud } from "lucide-react";
import { CalibrationFields } from "@/components/CalibrationFields";
import {
  formatBytes,
  type CompressedMediaResult,
} from "@/lib/imageCompression";
import { REGION_PRESETS } from "@/lib/presets";
import type {
  RegionId,
  SatelliteSource,
  ScenarioType,
  TelemetryInput,
} from "@/types/disaster";

interface MissionIntakeFormProps {
  telemetry: Omit<TelemetryInput, "timestamp">;
  primaryMedia: CompressedMediaResult | null;
  beforeMedia: CompressedMediaResult | null;
  isSubmitting: boolean;
  onPresetChange: (regionId: RegionId) => void;
  onDistrictChange: (district: string) => void;
  onScenarioChange: (scenario: ScenarioType) => void;
  onNumericChange: (
    field:
      | "droneLat"
      | "droneLng"
      | "altitudeMeters"
      | "yawDeg"
      | "pitchDeg"
      | "focalLengthMm"
      | "sensorWidthMm"
      | "rollDeg",
    rawValue: string
  ) => void;
  onSatelliteChange: (source: SatelliteSource) => void;
  onMediaSelect: (file: File | undefined, kind: "primary" | "before") => void;
  onClearPrimary: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/** 3-Step live mission intake form for Tamil Nadu disaster assessment. */
export function MissionIntakeForm({
  telemetry,
  primaryMedia,
  beforeMedia,
  isSubmitting,
  onPresetChange,
  onDistrictChange,
  onScenarioChange,
  onNumericChange,
  onSatelliteChange,
  onMediaSelect,
  onClearPrimary,
  onSubmit,
}: MissionIntakeFormProps) {
  return (
    <section
      aria-labelledby="intake-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-4"
    >
      <h2 id="intake-heading" className="text-base font-bold text-white">
        Live Mission Setup
      </h2>

      <form onSubmit={onSubmit} className="mt-4 space-y-5">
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
              onChange={(e) => onPresetChange(e.target.value as RegionId)}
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
                onChange={(e) => onDistrictChange(e.target.value)}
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
                  onScenarioChange(e.target.value as ScenarioType)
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

        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
            Step 2: Upload UAV / Drone / Satellite Photo or Video
          </p>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              onMediaSelect(e.dataTransfer.files?.[0], "primary");
            }}
            className="rounded-lg border border-dashed border-slate-600 bg-slate-950/80 p-4 text-center"
          >
            <label
              htmlFor="primary-media-upload"
              className="flex cursor-pointer flex-col items-center gap-1.5"
            >
              <UploadCloud
                className="h-6 w-6 text-sky-400"
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-white">
                Upload UAV / Drone / Satellite Photo or Video
              </span>
              <span className="text-[11px] text-slate-400">
                JPEG, PNG, WebP, MP4, WebM &bull; Auto-compressed &le;1024px JPEG
              </span>
            </label>
            <input
              id="primary-media-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              onChange={(e) => onMediaSelect(e.target.files?.[0], "primary")}
              className="sr-only"
            />
          </div>

          {primaryMedia && (
            <div className="overflow-hidden rounded-lg border border-emerald-500/40 bg-slate-950">
              {primaryMedia.isVideo && primaryMedia.videoUrl ? (
                <video
                  src={primaryMedia.videoUrl}
                  muted
                  playsInline
                  controls
                  className="h-32 w-full object-cover"
                />
              ) : (
                <img
                  src={primaryMedia.previewUrl}
                  alt="Uploaded disaster aerial preview"
                  className="h-32 w-full object-cover"
                />
              )}
              <div className="flex items-center justify-between bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-emerald-300">
                <span className="truncate">
                  {primaryMedia.originalName} (
                  {formatBytes(primaryMedia.compressedBytes)})
                </span>
                <button
                  type="button"
                  onClick={onClearPrimary}
                  className="ml-2 shrink-0 font-semibold text-slate-300 hover:text-white"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="before-media-upload"
              className="block text-[11px] font-medium text-slate-300"
            >
              Optional Pre-Disaster Comparison Image (Before vs. After)
            </label>
            <input
              id="before-media-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => onMediaSelect(e.target.files?.[0], "before")}
              className="mt-1 block w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-slate-800 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
            />
            {beforeMedia && (
              <p className="mt-1 text-[11px] text-emerald-300">
                Pre-disaster baseline ready:{" "}
                {formatBytes(beforeMedia.compressedBytes)}
              </p>
            )}
          </div>
        </div>

        <CalibrationFields
          telemetry={telemetry}
          onNumericChange={onNumericChange}
          onSatelliteChange={onSatelliteChange}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Running Live Multi-Agent Assessment...
            </>
          ) : (
            "Run Live Multi-Agent Assessment"
          )}
        </button>
      </form>
    </section>
  );
}
