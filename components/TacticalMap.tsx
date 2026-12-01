"use client";

import dynamic from "next/dynamic";
import type { QuickLocationChip } from "@/components/LeafletTacticalMap";
import type { AssessmentResult } from "@/types/disaster";

const LeafletTacticalMap = dynamic(
  () => import("@/components/LeafletTacticalMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-sm text-slate-300">
        Loading interactive Tamil Nadu Leaflet map...
      </div>
    ),
  }
);

interface TacticalMapProps {
  assessment: AssessmentResult | null;
  droneLat: number;
  droneLng: number;
  district: string;
  onSelectCoordinates?: (lat: number, lng: number) => void;
  onSelectQuickLocation?: (chip: QuickLocationChip) => void;
}

export function TacticalMap(props: TacticalMapProps) {
  return <LeafletTacticalMap {...props} />;
}
