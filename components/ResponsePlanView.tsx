"use client";

import { Download, ShieldAlert, Truck, Users, Package } from "lucide-react";
import type { AssessmentResult } from "@/types/disaster";

interface ResponsePlanViewProps {
  assessment: AssessmentResult;
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function ResponsePlanView({ assessment }: ResponsePlanViewProps) {
  const rankedZones = [...assessment.priorityZones].sort(
    (a, b) => b.urgencyScore - a.urgencyScore
  );

  const handleDownloadGeoJson = () => {
    triggerDownload(
      JSON.stringify(assessment.geoJsonFeatureCollection, null, 2),
      `${assessment.missionId.toLowerCase()}-detections.geojson`,
      "application/geo+json"
    );
  };

  const handleDownloadCsv = () => {
    triggerDownload(
      assessment.csvContent,
      `${assessment.missionId.toLowerCase()}-detections.csv`,
      "text/csv;charset=utf-8"
    );
  };

  return (
    <div className="space-y-6">
      {/* Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/90 p-4">
        <div>
          <h3 className="text-sm font-semibold text-white">
            TNSDMA / NDRF Tactical Exports
          </h3>
          <p className="text-xs text-slate-300">
            Georeferenced WGS84 detections ready for QGIS, ISRO Bhuvan, or state
            EOC spreadsheets.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadGeoJson}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download GeoJSON
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download CSV
          </button>
        </div>
      </div>

      {/* Ranked Priority Zones */}
      <div className="space-y-4">
        {rankedZones.length === 0 ? (
          <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-6 text-center text-sm text-slate-400">
            No priority zones returned for this sector.
          </div>
        ) : (
          rankedZones.map((zone, idx) => (
            <article
              key={zone.zoneId}
              className="rounded-xl border border-slate-700 bg-slate-900/90 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
                      RANK #{idx + 1}
                    </span>
                    <h4 className="text-base font-bold text-white">
                      {zone.name}
                    </h4>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    District: {zone.district} &bull; Coords:{" "}
                    <span className="font-mono">
                      {zone.lat.toFixed(5)}, {zone.lng.toFixed(5)}
                    </span>{" "}
                    &bull; Nearest Facility: {zone.nearestFacility}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-200 ring-1 ring-rose-500/40">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    Urgency {zone.urgencyScore}/100
                  </span>
                  <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold uppercase text-amber-200 ring-1 ring-amber-500/40">
                    Access: {zone.roadAccess.replace("_", " ")}
                  </span>
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200">
                    ~{zone.affectedPopulationEstimate.toLocaleString()} affected
                  </span>
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-200">{zone.rationale}</p>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-sky-300">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Teams
                  </p>
                  <p className="mt-1 text-xs text-slate-200">
                    {zone.dispatchPlan.teams}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-300">
                    <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                    Equipment
                  </p>
                  <p className="mt-1 text-xs text-slate-200">
                    {zone.dispatchPlan.equipment}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                    <Package className="h-3.5 w-3.5" aria-hidden="true" />
                    Relief Supplies
                  </p>
                  <p className="mt-1 text-xs text-slate-200">
                    {zone.dispatchPlan.supplies}
                  </p>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
