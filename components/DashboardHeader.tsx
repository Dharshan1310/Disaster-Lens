"use client";

import { Activity, CloudRain, Radio, Wind } from "lucide-react";
import type { WeatherSnapshot } from "@/types/disaster";

interface DashboardHeaderProps {
  district: string;
  weather: WeatherSnapshot | null;
  weatherLoading: boolean;
}

/** Semantic command-center header with live Open-Meteo weather and <=10m badge. */
export function DashboardHeader({
  district,
  weather,
  weatherLoading,
}: DashboardHeaderProps) {
  return (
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
              Live Agentic UAV + EO/SAR Assessment for TNSDMA, NDRF &amp; TN SDRF
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-2 rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-200"
            aria-live="polite"
          >
            <CloudRain className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            {weatherLoading ? (
              <span>Fetching live TN weather...</span>
            ) : weather ? (
              <span>
                {district}: {weather.conditionLabel} &bull;{" "}
                {weather.temperatureC}&deg;C &bull; Rain {weather.rainMm}mm
                &bull; <Wind className="inline h-3 w-3" aria-hidden="true" />{" "}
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
  );
}
