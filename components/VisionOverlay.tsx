"use client";

import { CheckCircle2, AlertTriangle, Crosshair } from "lucide-react";
import type { AssessmentResult, DamageLevel } from "@/types/disaster";

interface VisionOverlayProps {
  assessment: AssessmentResult;
  primaryPreviewUrl: string | null;
  isVideo: boolean;
}

const DAMAGE_BOX_STYLE: Record<
  DamageLevel,
  { border: string; badgeBg: string; badgeText: string }
> = {
  critical: {
    border: "border-rose-400 bg-rose-500/15",
    badgeBg: "bg-rose-600",
    badgeText: "text-white",
  },
  severe: {
    border: "border-amber-400 bg-amber-500/15",
    badgeBg: "bg-amber-500",
    badgeText: "text-slate-950",
  },
  moderate: {
    border: "border-yellow-300 bg-yellow-400/10",
    badgeBg: "bg-yellow-400",
    badgeText: "text-slate-950",
  },
  none: {
    border: "border-emerald-400 bg-emerald-500/10",
    badgeBg: "bg-emerald-500",
    badgeText: "text-slate-950",
  },
};

export function VisionOverlay({
  assessment,
  primaryPreviewUrl,
  isVideo,
}: VisionOverlayProps) {
  return (
    <div className="space-y-6">
      {/* Benchmark & KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Mean Positional Error
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {assessment.meanPositionalErrorMeters.toFixed(2)} m
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Pinhole + UAV GNSS ray-ground projection
          </p>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            &le; 10.0m Target Benchmark
          </p>
          <div className="mt-2 flex items-center gap-2">
            {assessment.passes10mTarget ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-sm font-semibold text-emerald-300 ring-1 ring-emerald-500/50">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                PASS (&le; 10.0 m)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-sm font-semibold text-rose-300 ring-1 ring-rose-500/50">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                EXCEEDS 10.0 m
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Georeferenced Detections
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {assessment.objects.length}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Mission ID: {assessment.missionId}
          </p>
        </div>
      </div>

      {/* Annotated Image / Sensor Viewport */}
      <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
          <h3 className="text-sm font-semibold text-slate-100">
            Annotated UAV / EO Frame ({assessment.regionLabel})
          </h3>
          <span className="text-xs text-slate-400">
            Normalized 0&ndash;1000 BBox Overlay
          </span>
        </div>

        <div className="relative aspect-video w-full bg-slate-950">
          {primaryPreviewUrl && !isVideo ? (
            <img
              src={primaryPreviewUrl}
              alt={`Disaster assessment frame for ${assessment.regionLabel}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px] p-6 text-center">
              <Crosshair
                className="mb-2 h-8 w-8 text-sky-400"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-200">
                {isVideo
                  ? "Video Frame Telemetry Overlay Active"
                  : "Telemetry-Only EO / SAR Sector Overlay"}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Bounding boxes are projected on the 0&ndash;1000 normalized sensor
                plane and georeferenced to Tamil Nadu WGS84 coordinates.
              </p>
            </div>
          )}

          {/* Bounding Boxes Overlay */}
          <div
            className="pointer-events-none absolute inset-0"
            aria-label="Detected object bounding boxes"
          >
            {assessment.objects.map((obj) => {
              const [xMin, yMin, xMax, yMax] = obj.bbox;
              const left = `${(xMin / 10).toFixed(2)}%`;
              const top = `${(yMin / 10).toFixed(2)}%`;
              const width = `${Math.max(2, (xMax - xMin) / 10).toFixed(2)}%`;
              const height = `${Math.max(2, (yMax - yMin) / 10).toFixed(2)}%`;
              const style = DAMAGE_BOX_STYLE[obj.damageLevel];

              return (
                <div
                  key={obj.id}
                  style={{ left, top, width, height }}
                  className={`absolute border-2 ${style.border} rounded-sm`}
                >
                  <span
                    className={`inline-block -translate-y-full rounded-t px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style.badgeBg} ${style.badgeText}`}
                  >
                    {obj.objectClass.replace("_", " ")} &bull; {obj.damageLevel}{" "}
                    ({Math.round(obj.confidence * 100)}%) &bull;{" "}
                    {obj.estimatedLat.toFixed(4)},{obj.estimatedLng.toFixed(4)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Georeferenced Detections Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900/90">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            Georeferenced object detections with WGS84 coordinates and positional error
          </caption>
          <thead>
            <tr className="border-b border-slate-700 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-300">
              <th scope="col" className="px-4 py-3">
                ID
              </th>
              <th scope="col" className="px-4 py-3">
                Class
              </th>
              <th scope="col" className="px-4 py-3">
                Damage
              </th>
              <th scope="col" className="px-4 py-3">
                Confidence
              </th>
              <th scope="col" className="px-4 py-3">
                Est. Latitude
              </th>
              <th scope="col" className="px-4 py-3">
                Est. Longitude
              </th>
              <th scope="col" className="px-4 py-3">
                Pos. Error
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-200">
            {assessment.objects.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-6 text-center text-slate-400"
                >
                  No objects detected in this pass.
                </td>
              </tr>
            ) : (
              assessment.objects.map((obj) => {
                const style = DAMAGE_BOX_STYLE[obj.damageLevel];
                return (
                  <tr key={obj.id} className="hover:bg-slate-800/50">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-300">
                      {obj.id}
                    </td>
                    <td className="px-4 py-2.5 font-medium capitalize">
                      {obj.objectClass.replace("_", " ")}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs font-semibold uppercase ${style.badgeBg} ${style.badgeText}`}
                      >
                        {obj.damageLevel}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {Math.round(obj.confidence * 100)}%
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">
                      {obj.estimatedLat.toFixed(6)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">
                      {obj.estimatedLng.toFixed(6)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-sky-300">
                      &plusmn;{obj.positionalErrorMeters.toFixed(2)} m
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
