import L from "leaflet";
import { TARGET_ERROR_THRESHOLD_METERS } from "@/lib/georeferencing";
import type {
  AssessmentResult,
  CriticalFacility,
  DetectedObject,
  RegionId,
  RoadSegment,
} from "@/types/disaster";

/** Quick-select Tamil Nadu basin/coastal coordinate chip. */
export interface QuickLocationChip {
  label: string;
  district: string;
  regionId: RegionId;
  lat: number;
  lng: number;
}

/** Pre-configured Tamil Nadu quick-jump locations for the tactical map. */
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

const FACILITY_BADGE: Record<CriticalFacility["type"], string> = {
  hospital: "H",
  helipad: "HELI",
  fire_station: "FIRE",
  relief_camp: "CAMP",
};

/**
 * Renders UAV GNSS position, road corridors, critical facilities, dispatch
 * vectors, priority zones, and georeferenced detections onto a Leaflet LayerGroup.
 */
export function renderAssessmentOverlays(
  map: L.Map,
  group: L.LayerGroup,
  assessment: AssessmentResult | null,
  droneLat: number,
  droneLng: number,
  district: string
): void {
  group.clearLayers();

  L.circle([droneLat, droneLng], {
    radius: TARGET_ERROR_THRESHOLD_METERS,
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

  for (const fac of assessment.facilities) {
    boundsPoints.push([fac.lat, fac.lng]);
    const color = FACILITY_COLOR[fac.status];
    const icon = L.divIcon({
      className: "",
      html: `<div style="background:${color};color:#020617;font-weight:800;font-size:10px;padding:2px 5px;border-radius:4px;border:2px solid #0f172a;white-space:nowrap;">${FACILITY_BADGE[fac.type]}</div>`,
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
        { color: "#22d3ee", weight: 3, dashArray: "6 6", opacity: 0.9 }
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

  for (const obj of assessment.objects) {
    boundsPoints.push([obj.estimatedLat, obj.estimatedLng]);
    const passesTarget =
      obj.positionalErrorMeters <= TARGET_ERROR_THRESHOLD_METERS;

    L.circleMarker([obj.estimatedLat, obj.estimatedLng], {
      radius: 7,
      color: "#020617",
      weight: 1.5,
      fillColor: DAMAGE_COLOR[obj.damageLevel],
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
}
