"use client";

import { GitCompare } from "lucide-react";
import type { MultiTemporalChangeReport } from "@/types/disaster";

interface MultiTemporalChangeCardProps {
  changeReport: MultiTemporalChangeReport;
  beforePreviewUrl?: string | null;
  primaryPreviewUrl?: string | null;
}

/** Displays pre-disaster vs. post-disaster multi-temporal change findings. */
export function MultiTemporalChangeCard({
  changeReport,
  beforePreviewUrl,
  primaryPreviewUrl,
}: MultiTemporalChangeCardProps) {
  const columns = [
    {
      title: "Newly Flooded Zones",
      colorClass: "text-sky-300",
      items: changeReport.newlyFloodedZones,
    },
    {
      title: "Structural Damage Changes",
      colorClass: "text-amber-300",
      items: changeReport.structuralChanges,
    },
    {
      title: "Newly Blocked Roads",
      colorClass: "text-rose-300",
      items: changeReport.newlyBlockedRoads,
    },
  ];

  return (
    <section
      aria-labelledby="change-detection-heading"
      className="rounded-xl border border-amber-500/40 bg-slate-900/90 p-5"
    >
      <div className="flex items-center gap-2">
        <GitCompare className="h-5 w-5 text-amber-400" aria-hidden="true" />
        <h3
          id="change-detection-heading"
          className="text-base font-bold text-white"
        >
          Multi-Temporal Change Detection (Before vs. After)
        </h3>
      </div>

      <p className="mt-2 text-sm text-slate-200">{changeReport.summary}</p>

      {beforePreviewUrl && primaryPreviewUrl && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <figure className="overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
            <img
              src={beforePreviewUrl}
              alt="Pre-disaster baseline comparison frame"
              className="h-40 w-full object-cover"
            />
            <figcaption className="px-3 py-1.5 text-xs font-semibold text-slate-300">
              Pre-Disaster Baseline
            </figcaption>
          </figure>
          <figure className="overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
            <img
              src={primaryPreviewUrl}
              alt="Post-disaster assessment frame"
              className="h-40 w-full object-cover"
            />
            <figcaption className="px-3 py-1.5 text-xs font-semibold text-amber-300">
              Post-Disaster Impact Frame
            </figcaption>
          </figure>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {columns.map((col) => (
          <div
            key={col.title}
            className="rounded-lg border border-slate-800 bg-slate-950/70 p-3"
          >
            <p
              className={`text-xs font-semibold uppercase tracking-wide ${col.colorClass}`}
            >
              {col.title}
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-200">
              {col.items.length > 0 ? (
                col.items.map((item, idx) => (
                  <li key={`${col.title}-${idx}`}>{item}</li>
                ))
              ) : (
                <li className="text-slate-400">None reported</li>
              )}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
