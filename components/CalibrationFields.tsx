"use client";

import { ChevronDown } from "lucide-react";
import type { SatelliteSource, TelemetryInput } from "@/types/disaster";

type NumericTelemetryField =
  | "droneLat"
  | "droneLng"
  | "altitudeMeters"
  | "yawDeg"
  | "pitchDeg"
  | "focalLengthMm"
  | "sensorWidthMm"
  | "rollDeg";

const CALIBRATION_INPUTS: Array<{
  id: string;
  field: NumericTelemetryField;
  label: string;
  step?: string;
  min?: number;
  max?: number;
}> = [
  { id: "drone-lat", field: "droneLat", label: "Drone Lat", step: "0.0001" },
  { id: "drone-lng", field: "droneLng", label: "Drone Lng", step: "0.0001" },
  {
    id: "altitude-m",
    field: "altitudeMeters",
    label: "Altitude (m)",
    min: 5,
    max: 5000,
  },
  { id: "yaw-deg", field: "yawDeg", label: "Yaw (°)" },
  { id: "pitch-deg", field: "pitchDeg", label: "Pitch (°)" },
  {
    id: "focal-mm",
    field: "focalLengthMm",
    label: "Focal Length (mm)",
    step: "0.1",
  },
  {
    id: "sensor-mm",
    field: "sensorWidthMm",
    label: "Sensor Width (mm)",
    step: "0.1",
  },
  { id: "roll-deg", field: "rollDeg", label: "Roll (°)" },
];

interface CalibrationFieldsProps {
  telemetry: Omit<TelemetryInput, "timestamp">;
  onNumericChange: (field: NumericTelemetryField, rawValue: string) => void;
  onSatelliteChange: (source: SatelliteSource) => void;
}

/** Collapsible UAV GNSS, attitude, camera intrinsics, and EO source controls. */
export function CalibrationFields({
  telemetry,
  onNumericChange,
  onSatelliteChange,
}: CalibrationFieldsProps) {
  return (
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
              onSatelliteChange(e.target.value as SatelliteSource)
            }
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
          >
            <option value="ISRO Bhuvan / CartoSAT">
              ISRO Bhuvan / CartoSAT
            </option>
            <option value="Sentinel-1 SAR">Sentinel-1 SAR</option>
            <option value="Sentinel-2 Optical">Sentinel-2 Optical</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {CALIBRATION_INPUTS.map((cfg) => (
            <div key={cfg.id}>
              <label
                htmlFor={cfg.id}
                className="block text-[11px] text-slate-300"
              >
                {cfg.label}
              </label>
              <input
                id={cfg.id}
                type="number"
                step={cfg.step}
                min={cfg.min}
                max={cfg.max}
                value={telemetry[cfg.field]}
                onChange={(e) => onNumericChange(cfg.field, e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
              />
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}
