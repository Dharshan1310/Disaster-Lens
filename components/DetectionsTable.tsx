"use client";

import { DAMAGE_BOX_STYLE } from "@/lib/videoAnnotator";
import type { DetectedObject } from "@/types/disaster";

interface DetectionsTableProps {
  objects: DetectedObject[];
}

/** Accessible tabular breakdown of georeferenced detections and WGS84 errors. */
export function DetectionsTable({ objects }: DetectionsTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900/90">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">
          Georeferenced object detections with WGS84 coordinates and positional error
        </caption>
        <thead>
          <tr className="border-b border-slate-700 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-300">
            <th scope="col" className="px-4 py-3">ID</th>
            <th scope="col" className="px-4 py-3">Class</th>
            <th scope="col" className="px-4 py-3">Damage</th>
            <th scope="col" className="px-4 py-3">Confidence</th>
            <th scope="col" className="px-4 py-3">Est. Latitude</th>
            <th scope="col" className="px-4 py-3">Est. Longitude</th>
            <th scope="col" className="px-4 py-3">Pos. Error</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800 text-slate-200">
          {objects.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                No objects detected in this pass.
              </td>
            </tr>
          ) : (
            objects.map((obj) => {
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
  );
}
