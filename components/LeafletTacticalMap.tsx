"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Layers, MapPin } from "lucide-react";
import {
  QUICK_TN_LOCATIONS,
  renderAssessmentOverlays,
  type QuickLocationChip,
} from "@/lib/leafletOverlays";
import type { AssessmentResult } from "@/types/disaster";

export type { QuickLocationChip };

interface LeafletTacticalMapProps {
  assessment: AssessmentResult | null;
  droneLat: number;
  droneLng: number;
  district: string;
  onSelectCoordinates?: (lat: number, lng: number) => void;
  onSelectQuickLocation?: (chip: QuickLocationChip) => void;
}

type BaseLayerKind = "osm" | "satellite";

const OSM_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ESRI_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{x}/{y}";

/**
 * Interactive Leaflet tactical map supporting OpenStreetMap & Esri Satellite
 * layers, click-to-set coordinates, and post-mission geospatial overlays.
 */
export default function LeafletTacticalMap({
  assessment,
  droneLat,
  droneLng,
  district,
  onSelectCoordinates,
  onSelectQuickLocation,
}: LeafletTacticalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectCoordsRef = useRef(onSelectCoordinates);
  onSelectCoordsRef.current = onSelectCoordinates;

  const [baseLayer, setBaseLayer] = useState<BaseLayerKind>("osm");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [droneLat, droneLng],
      zoom: 14,
      zoomControl: true,
    });

    const osmLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    });
    osmLayer.addTo(map);
    tileLayerRef.current = osmLayer;

    overlayGroupRef.current = L.layerGroup().addTo(map);

    map.on("click", (ev: L.LeafletMouseEvent) => {
      onSelectCoordsRef.current?.(
        Number(ev.latlng.lat.toFixed(6)),
        Number(ev.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      overlayGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const nextTile =
      baseLayer === "osm"
        ? L.tileLayer(OSM_TILE_URL, {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19,
          })
        : L.tileLayer(ESRI_TILE_URL, {
            attribution: "Tiles &copy; Esri World Imagery",
            maxZoom: 19,
          });

    nextTile.addTo(map);
    tileLayerRef.current = nextTile;
  }, [baseLayer]);

  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;
    renderAssessmentOverlays(map, group, assessment, droneLat, droneLng, district);
  }, [assessment, droneLat, droneLng, district]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <Layers className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <span className="font-semibold text-white">Base Map:</span>
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
            <button
              type="button"
              onClick={() => setBaseLayer("osm")}
              aria-pressed={baseLayer === "osm"}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                baseLayer === "osm"
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Street &amp; District Map (OpenStreetMap)
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer("satellite")}
              aria-pressed={baseLayer === "satellite"}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                baseLayer === "satellite"
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Satellite Imagery (Esri World Imagery)
            </button>
          </div>
        </div>

        <span className="text-xs text-slate-400">
          Click anywhere on the Tamil Nadu map to update UAV coordinates
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300">
          <MapPin className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          Quick TN Locations:
        </span>
        {QUICK_TN_LOCATIONS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => onSelectQuickLocation?.(chip)}
            className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-200 transition hover:border-sky-500 hover:bg-slate-800 hover:text-white"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="h-[460px] w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
        aria-label={`Interactive Tamil Nadu Leaflet map centered on ${district}`}
      />
    </div>
  );
}
