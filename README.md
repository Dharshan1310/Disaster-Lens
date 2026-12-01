# DisasterAI — Tamil Nadu & India Emergency Assessment System

**DisasterAI** is an agentic multimodal disaster assessment, UAV georeferencing, and emergency dispatch system built for **Tamil Nadu State Disaster Management Authority (TNSDMA)**, **NDRF (4th Bn Arakkonam)**, and **TN SDRF** operations.

---

## Key Capabilities

- **100% Live Multimodal & Multi-Temporal Fusion**:
  - Accepts real user-uploaded UAV/drone/satellite imagery (`JPEG`, `PNG`, `WebP`) and video (`MP4`, `WebM`) alongside an optional **Pre-Disaster Comparison Image** for before-vs-after change detection.
  - Fuses Earth Observation metadata (`ISRO Bhuvan / CartoSAT`, `Sentinel-1 SAR`, `Sentinel-2 Optical`) with live meteorological data from **Open-Meteo** (`temperature`, `rain`, `wind speed`, `wind gusts`).
- **Pinhole Camera + UAV GNSS Georeferencing ($\le 10.0\text{ m}$ Target)**:
  - Projects normalized `0..1000` bounding-box centers into WGS84 `(estimatedLat, estimatedLng)` coordinates using altitude, gimbal attitude (`pitch`, `yaw`, `roll`), and camera intrinsics (`focalLengthMm`, `sensorWidthMm`, pixel resolution).
  - Evaluates per-object 1-sigma positional uncertainty and verifies `meanPositionalErrorMeters <= 10.0`.
- **Onboard Video Analytics & Exports**:
  - Automatically extracts a representative video frame client-side (`<= 1024px` JPEG at `0.8` quality) for `/api/assess` while rendering a synchronized HTML5 `<canvas>` overlay over playing video frames.
  - Exports **Annotated Video (`.webm`)** via `captureStream()` + `MediaRecorder`, **GeoJSON** (`FeatureCollection` with object class, bbox, coordinates, and timestamp), and **CSV**.
- **Interactive Tamil Nadu Tactical Map**:
  - Built with **Leaflet** (`OpenStreetMap` street/district layer + `Esri World Imagery` satellite layer), click-to-set coordinates, quick Tamil Nadu basin chips, critical facility markers, road passability lines, and dispatch vectors.

---

## Pinhole Georeferencing Equations

Given a normalized bounding-box center $(c_x, c_y) \in [0, 1000]^2$, sensor width $W_s$ (mm), focal length $f$ (mm), and image aspect ratio $r = H_{\text{px}} / W_{\text{px}}$:

$$
x_{\text{cam}} = \left(\frac{c_x}{1000} - 0.5\right) W_s, \qquad
y_{\text{cam}} = \left(0.5 - \frac{c_y}{1000}\right) (W_s \cdot r), \qquad
z_{\text{cam}} = f
$$

The normalized camera ray $\hat{\mathbf{r}}_0$ is rotated by roll ($\phi$), off-nadir pitch ($\theta$), and clockwise-from-North yaw ($\psi$) to obtain the local East-North-Down ray $(d_E, d_N, d_D)$:

$$
s = \frac{\text{altitudeMeters}}{\max(d_D, 0.12)}, \qquad
\Delta E = s \cdot d_E, \qquad
\Delta N = s \cdot d_N
$$

$$
\text{lat}_{\text{est}} = \text{lat}_{\text{uav}} + \frac{\Delta N}{R_\oplus \cdot \frac{\pi}{180}}, \qquad
\text{lng}_{\text{est}} = \text{lng}_{\text{uav}} + \frac{\Delta E}{R_\oplus \cdot \frac{\pi}{180} \cdot \cos(\text{lat}_{\text{uav}})}
$$

where $R_\oplus = 6{,}371{,}000\text{ m}$. Per-object 1-sigma positional error combines UAV GNSS CEP ($1.5\text{ m}$), 2-pixel Ground Sample Distance quantization, and $0.8^\circ$ attitude uncertainty.

---

## 5-Agent Reasoning Pipeline

```mermaid
flowchart LR
  Input["UAV Photo/Video + Pre-Disaster Image + Telemetry + Open-Meteo"] --> A1["1. Vision & Multi-Temporal Interpreter"]
  A1 --> A2["2. Damage & Change Analyst"]
  A2 --> Geo["Pinhole + GNSS Georeferencing (<= 10.0m Target)"]
  Geo --> A3["3. Geospatial & Access Reasoner"]
  A3 --> A4["4. Priority & Triage Scorer"]
  A4 --> A5["5. Emergency Response Planner (NDRF / SDRF / TNSDMA)"]
  A5 --> Out["Annotated Vision/WebM + Leaflet Map + GeoJSON & CSV"]
```

---

## Security & Accessibility Highlights

- **Server-Only Secrets**: `GEMINI_API_KEY` is read exclusively in `/app/api/assess/route.ts` and never exposed to client bundles or error responses (`safeErrorMessage`).
- **Strict Input & Upload Validation**: `lib/validation.ts` enforces physical telemetry bounds, string sanitization, `8 MB` max file size, and MIME allowlisting (`image/jpeg`, `image/png`, `image/webp`, `video/mp4`, `video/webm`).
- **WCAG AA Accessibility**: Semantic landmarks (`<header>`, `<main>`, `<nav>`, `<section>`), skip-to-content link, `:focus-visible` outlines, `aria-live="polite"` status announcements, and keyboard-navigable tabs (`ArrowLeft`, `ArrowRight`, `Home`, `End`).

---

## Setup & Verification

1. **Configure `.env`** in `Disaster-Lens/`:
   ```env
   GEMINI_API_KEY=your_google_ai_studio_key
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
2. **Install dependencies & run checks**:
   ```bash
   npm install
   npm run typecheck
   npm test
   npm run build
   npm run dev
   ```
3. Open `http://localhost:3006` in your browser.
