"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Layers, MapPin } from "lucide-react";
import type {
  AssessmentResult,
  CriticalFacility,
  DetectedObject,
  RegionId,
  RoadSegment,
} from "@/types/disaster";

export interface QuickLocationChip {
  label: string;
  district: string;
  regionId: RegionId;
  lat: number;
  lng: number;
}

export const QUICK_TN_LOCATIONS: QuickLocationChip[] = [
  {
    label: "Kuthambakkam / Chembarambakkam Basin",
    district: "Tiruvallur",
    regionId: "custom_tn_site",
    lat: 13.0279,
    lng: 80.0642,
  },
  {
    label: "Adyar / Kotturpuram Chennai",
    district: "Chennai",
    regionId: "chennai_adyar_flood",
    lat: 13.0156,
    lng: 80.2415,
  },
  {
    label: "Silver Beach Cuddalore",
    district: "Cuddalore",
    regionId: "cuddalore_cyclone_surge",
    lat: 11.748,
    lng: 79.7714,
  },
  {
    label: "Nagapattinam Coast",
    district: "Nagapattinam",
    regionId: "nagapattinam_delta_inundation",
    lat: 10.7672,
    lng: 79.8449,
  },
];

interface LeafletTacticalMapProps {
  assessment: AssessmentResult | null;
  droneLat: number;
  droneLng: number;
  district: string;
  onSelectCoordinates?: (lat: number, lng: number) => void;
  onSelectQuickLocation?: (chip: QuickLocationChip) => void;
}

type BaseLayerKind = "osm" | "satellite";

const DAMAGE_COLOR: Record<DetectedObject["damageLevel"], string> = {
  critical: "#f43f5e",
  severe: "#f59e0b",
  moderate: "#facc15",
  none: "#10b981",
};

const FACILITY_COLOR: Record<CriticalFacility["status"], string> = {
  operational: "#10b981",
  congested: "#f59e0b",
  flooded: "#f43f5e",
};

const ROAD_COLOR: Record<RoadSegment["status"], string> = {
  clear: "#10b981",
  waterlogged: "#f59e0b",
  blocked: "#f43f5e",
};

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

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [droneLat, droneLng],
      zoom: 14,
      zoomControl: true,
    });

    const osmLayer = L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }
    );
    osmLayer.addTo(map);
    tileLayerRef.current = osmLayer;

    const overlays = L.layerGroup().addTo(map);
    overlayGroupRef.current = overlays;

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

  // Switch between OpenStreetMap and Esri World Imagery
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const nextTile =
      baseLayer === "osm"
        ? L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19,
          })
        : L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{x}/{y}",
            {
              attribution: "Tiles &copy; Esri World Imagery",
              maxZoom: 19,
            }
          );

    nextTile.addTo(map);
    tileLayerRef.current = nextTile;
  }, [baseLayer]);

  // Update map center & overlays when coordinates or assessment change
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // UAV Position Marker + 10m accuracy circle
    L.circle([droneLat, droneLng], {
      radius: 10,
      color: "#38bdf8",
      weight: 2,
      fillColor: "#38bdf8",
      fillOpacity: 0.15,
    }).addTo(group);

    L.circleMarker([droneLat, droneLng], {
      radius: 8,
      color: "#020617",
      weight: 2,
      fillColor: "#38bdf8",
      fillOpacity: 1,
    })
      .bindPopup(
        `<div style="color:#0f172a;font-size:12px;">
          <strong>UAV GNSS Position</strong><br/>
          ${district}, Tamil Nadu<br/>
          ${droneLat.toFixed(5)}, ${droneLng.toFixed(5)}
        </div>`
      )
      .addTo(group);

    if (!assessment) {
      map.setView([droneLat, droneLng], 13);
      return;
    }

    const boundsPoints: L.LatLngExpression[] = [[droneLat, droneLng]];

    // Road Corridors
    for (const road of assessment.roads) {
      const lineCoords: L.LatLngExpression[] = [
        [road.lat1, road.lng1],
        [road.lat2, road.lng2],
      ];
      boundsPoints.push(...lineCoords);

      L.polyline(lineCoords, {
        color: ROAD_COLOR[road.status],
        weight: 5,
        opacity: 0.9,
        dashArray: road.status === "waterlogged" ? "8 6" : undefined,
      })
        .bindPopup(
          `<div style="color:#0f172a;font-size:12px;">
            <strong>${road.name}</strong><br/>
            Status: <span style="text-transform:uppercase;font-weight:700;">${road.status}</span>
          </div>`
        )
        .addTo(group);
    }

    // Critical Facilities
    for (const fac of assessment.facilities) {
      boundsPoints.push([fac.lat, fac.lng]);
      const color = FACILITY_COLOR[fac.status];
      const badge =
        fac.type === "hospital"
          ? "H"
          : fac.type === "helipad"
          ? "HELI"
          : fac.type === "fire_station"
          ? "FIRE"
          : "CAMP";

      const icon = L.divIcon({
        className: "",
        html: `<div style="background:${color};color:#020617;font-weight:800;font-size:10px;padding:2px 5px;border-radius:4px;border:2px solid #0f172a;white-space:nowrap;">${badge}</div>`,
        iconSize: [36, 20],
        iconAnchor: [18, 10],
      });

      L.marker([fac.lat, fac.lng], { icon })
        .bindPopup(
          `<div style="color:#0f172a;font-size:12px;">
            <strong>${fac.name}</strong><br/>
            Type: ${fac.type.replace("_", " ")}<br/>
            Status: <span style="text-transform:uppercase;font-weight:700;">${fac.status}</span>
          </div>`
        )
        .addTo(group);
    }

    // Dispatch Vectors (Priority Zones -> Nearest Facility)
    for (const zone of assessment.priorityZones) {
      boundsPoints.push([zone.lat, zone.lng]);
      const targetFac =
        assessment.facilities.find((f) =>
          f.name
            .toLowerCase()
            .includes(zone.nearestFacility.toLowerCase().slice(0, 8))
        ) ?? assessment.facilities[0];

      if (targetFac) {
        L.polyline(
          [
            [targetFac.lat, targetFac.lng],
            [zone.lat, zone.lng],
          ],
          {
            color: "#22d3ee",
            weight: 3,
            dashArray: "6 6",
            opacity: 0.9,
          }
        )
          .bindPopup(
            `<div style="color:#0f172a;font-size:12px;">
              <strong>Dispatch Route</strong><br/>
              ${targetFac.name} &rarr; ${zone.name}
            </div>`
          )
          .addTo(group);
      }

      L.circleMarker([zone.lat, zone.lng], {
        radius: 11,
        color: "#fb7185",
        weight: 2,
        fillColor: "#f43f5e",
        fillOpacity: 0.35,
      })
        .bindPopup(
          `<div style="color:#0f172a;font-size:12px;">
            <strong>Priority Zone: ${zone.name}</strong><br/>
            Urgency: ${zone.urgencyScore}/100<br/>
            Est. Affected: ${zone.affectedPopulationEstimate.toLocaleString()}<br/>
            Access: ${zone.roadAccess.replace("_", " ")}
          </div>`
        )
        .addTo(group);
    }

    // Georeferenced Detected Objects
    for (const obj of assessment.objects) {
      boundsPoints.push([obj.estimatedLat, obj.estimatedLng]);
      const color = DAMAGE_COLOR[obj.damageLevel];
      const passesTarget = obj.positionalErrorMeters <= 10.0;

      L.circleMarker([obj.estimatedLat, obj.estimatedLng], {
        radius: 7,
        color: "#020617",
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div style="color:#0f172a;font-size:12px;">
            <strong style="text-transform:capitalize;">${obj.objectClass.replace("_", " ")} (${obj.id})</strong><br/>
            Damage: <span style="text-transform:uppercase;font-weight:700;">${obj.damageLevel}</span> (${Math.round(obj.confidence * 100)}%)<br/>
            Lat/Lng: ${obj.estimatedLat.toFixed(6)}, ${obj.estimatedLng.toFixed(6)}<br/>
            <span style="display:inline-block;margin-top:4px;padding:1px 6px;border-radius:999px;font-weight:700;background:${passesTarget ? "#d1fae5" : "#ffe4e6"};color:${passesTarget ? "#065f46" : "#9f1239"};">
              &plusmn;${obj.positionalErrorMeters.toFixed(2)} m (${passesTarget ? "PASS <=10m" : ">10m"})
            </span>
          </div>`
        )
        .addTo(group);
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 15 });
    } else {
      map.setView([droneLat, droneLng], 14);
    }
  }, [assessment, droneLat, droneLng, district]);

  return (
    <div className="space-y-3">
      {/* Map Controls & Layer Toggle */}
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

      {/* Quick Tamil Nadu Location Chips */}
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

      {/* Real Interactive Leaflet Map */}
      <div
        ref={containerRef}
        className="h-[460px] w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
        aria-label={`Interactive Tamil Nadu Leaflet map centered on ${district}`}
      />
    </div>
  );
}
