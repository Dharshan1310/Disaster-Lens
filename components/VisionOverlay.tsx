"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  GitCompare,
  Loader2,
  Video,
} from "lucide-react";
import type {
  AssessmentResult,
  DamageLevel,
  DetectedObject,
} from "@/types/disaster";

interface VisionOverlayProps {
  assessment: AssessmentResult;
  primaryPreviewUrl: string | null;
  videoUrl: string | null;
  isVideo: boolean;
  beforePreviewUrl?: string | null;
}

const DAMAGE_BOX_STYLE: Record<
  DamageLevel,
  { border: string; badgeBg: string; badgeText: string; strokeHex: string; textHex: string }
> = {
  critical: {
    border: "border-rose-400 bg-rose-500/15",
    badgeBg: "bg-rose-600",
    badgeText: "text-white",
    strokeHex: "#f43f5e",
    textHex: "#ffffff",
  },
  severe: {
    border: "border-amber-400 bg-amber-500/15",
    badgeBg: "bg-amber-500",
    badgeText: "text-slate-950",
    strokeHex: "#f59e0b",
    textHex: "#020617",
  },
  moderate: {
    border: "border-yellow-300 bg-yellow-400/10",
    badgeBg: "bg-yellow-400",
    badgeText: "text-slate-950",
    strokeHex: "#facc15",
    textHex: "#020617",
  },
  none: {
    border: "border-emerald-400 bg-emerald-500/10",
    badgeBg: "bg-emerald-500",
    badgeText: "text-slate-950",
    strokeHex: "#10b981",
    textHex: "#020617",
  },
};

function drawDetectionsOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  objects: DetectedObject[],
  pulsePhase = 0
) {
  const pulseAlpha = 0.12 + 0.08 * Math.sin(pulsePhase);
  ctx.lineWidth = Math.max(2, Math.round(width / 360));
  ctx.font = `bold ${Math.max(11, Math.round(width / 68))}px ui-sans-serif, system-ui, sans-serif`;

  for (const obj of objects) {
    const [xMin, yMin, xMax, yMax] = obj.bbox;
    const x = (xMin / 1000) * width;
    const y = (yMin / 1000) * height;
    const w = Math.max(12, ((xMax - xMin) / 1000) * width);
    const h = Math.max(12, ((yMax - yMin) / 1000) * height);
    const style = DAMAGE_BOX_STYLE[obj.damageLevel];

    ctx.fillStyle = `${style.strokeHex}${Math.round(pulseAlpha * 255)
      .toString(16)
      .padStart(2, "0")}`;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = style.strokeHex;
    ctx.strokeRect(x, y, w, h);

    const label = `${obj.objectClass.replace("_", " ").toUpperCase()} • ${obj.damageLevel.toUpperCase()} (${Math.round(
      obj.confidence * 100
    )}%) • ${obj.estimatedLat.toFixed(4)},${obj.estimatedLng.toFixed(4)}`;

    const textWidth = ctx.measureText(label).width;
    const padX = 6;
    const tagH = Math.max(18, Math.round(width / 46));
    const tagY = Math.max(0, y - tagH);

    ctx.fillStyle = style.strokeHex;
    ctx.fillRect(x, tagY, textWidth + padX * 2, tagH);

    ctx.fillStyle = style.textHex;
    ctx.fillText(label, x + padX, tagY + tagH - 5);
  }
}

export function VisionOverlay({
  assessment,
  primaryPreviewUrl,
  videoUrl,
  isVideo,
  beforePreviewUrl,
}: VisionOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [videoExportError, setVideoExportError] = useState<string | null>(null);

  const syncOverlayCanvas = useCallback(
    (phase = 0) => {
      const video = videoRef.current;
      const canvas = overlayCanvasRef.current;
      if (!video || !canvas) return;

      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      drawDetectionsOnCanvas(ctx, w, h, assessment.objects, phase);
    },
    [assessment.objects]
  );

  // Synchronized Canvas overlay animation over playing video frames
  useEffect(() => {
    if (!isVideo || !videoUrl) return;
    const video = videoRef.current;
    if (!video) return;

    let rafId = 0;
    let phase = 0;

    const renderLoop = () => {
      phase += 0.12;
      syncOverlayCanvas(phase);
      if (!video.paused && !video.ended) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    const onPlay = () => {
      rafId = requestAnimationFrame(renderLoop);
    };
    const onStatic = () => {
      syncOverlayCanvas(0);
    };

    video.addEventListener("play", onPlay);
    video.addEventListener("loadeddata", onStatic);
    video.addEventListener("seeked", onStatic);
    video.addEventListener("pause", onStatic);

    if (video.readyState >= 2) {
      syncOverlayCanvas(0);
    }

    return () => {
      cancelAnimationFrame(rafId);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("loadeddata", onStatic);
      video.removeEventListener("seeked", onStatic);
      video.removeEventListener("pause", onStatic);
    };
  }, [isVideo, videoUrl, syncOverlayCanvas]);

  const handleDownloadAnnotatedVideo = async () => {
    const sourceVideo = videoRef.current;
    if (!sourceVideo || !videoUrl) return;

    setVideoExportError(null);
    setIsExportingVideo(true);

    try {
      const w = sourceVideo.videoWidth || 960;
      const h = sourceVideo.videoHeight || 540;

      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = w;
      exportCanvas.height = h;
      const ctx = exportCanvas.getContext("2d");
      if (!ctx) {
        throw new Error("Canvas 2D context unavailable.");
      }

      const stream = exportCanvas.captureStream(24);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: "video/webm" }));
        };
      });

      const wasLooping = sourceVideo.loop;
      sourceVideo.loop = false;
      sourceVideo.currentTime = 0;

      recorder.start(100);
      await sourceVideo.play();

      let phase = 0;
      const drawFrame = () => {
        if (sourceVideo.ended || sourceVideo.paused) {
          if (recorder.state === "recording") {
            recorder.stop();
          }
          return;
        }
        phase += 0.12;
        ctx.drawImage(sourceVideo, 0, 0, w, h);
        drawDetectionsOnCanvas(ctx, w, h, assessment.objects, phase);
        requestAnimationFrame(drawFrame);
      };
      requestAnimationFrame(drawFrame);

      // Cap export at 15 seconds if video is very long so browser stays responsive
      const timeoutId = window.setTimeout(() => {
        if (!sourceVideo.paused) sourceVideo.pause();
        if (recorder.state === "recording") recorder.stop();
      }, 15000);

      const webmBlob = await recordingDone;
      window.clearTimeout(timeoutId);
      sourceVideo.loop = wasLooping;

      const dlUrl = URL.createObjectURL(webmBlob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${assessment.missionId.toLowerCase()}-annotated.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(dlUrl);
    } catch (err) {
      setVideoExportError(
        err instanceof Error
          ? err.message
          : "Annotated WebM export is not supported in this browser."
      );
    } finally {
      setIsExportingVideo(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Benchmark & KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Mean Positional Error
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {assessment.meanPositionalErrorMeters.toFixed(2)} m
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Pinhole + UAV GNSS ray-ground projection
          </p>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            &le; 10.0m Target Benchmark
          </p>
          <div className="mt-2 flex items-center gap-2">
            {assessment.passes10mTarget ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-sm font-semibold text-emerald-300 ring-1 ring-emerald-500/50">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                PASS (&le; 10.0 m)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-sm font-semibold text-rose-300 ring-1 ring-rose-500/50">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                EXCEEDS 10.0 m
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Georeferenced Detections
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {assessment.objects.length}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Mission ID: {assessment.missionId}
          </p>
        </div>
      </div>

      {/* Annotated Image OR Synchronized Video Canvas Overlay */}
      <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
          <div className="flex items-center gap-2">
            {isVideo && (
              <Video className="h-4 w-4 text-sky-400" aria-hidden="true" />
            )}
            <h3 className="text-sm font-semibold text-slate-100">
              {isVideo
                ? `Live Annotated UAV Video (${assessment.regionLabel})`
                : `Annotated UAV / EO Frame (${assessment.regionLabel})`}
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">
              Normalized 0&ndash;1000 BBox Overlay
            </span>
            {isVideo && videoUrl && (
              <button
                type="button"
                onClick={handleDownloadAnnotatedVideo}
                disabled={isExportingVideo}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
              >
                {isExportingVideo ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    Recording .webm...
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download Annotated Video (.webm)
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {videoExportError && (
          <div className="border-b border-rose-500/40 bg-rose-950/60 px-4 py-2 text-xs text-rose-200">
            {videoExportError}
          </div>
        )}

        {isVideo && videoUrl ? (
          <div className="relative aspect-video w-full bg-black">
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              muted
              playsInline
              className="h-full w-full object-contain"
            />
            <canvas
              ref={overlayCanvasRef}
              aria-label="Animated bounding box overlay over playing video"
              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
            />
          </div>
        ) : (
          <div className="relative aspect-video w-full bg-slate-950">
            {primaryPreviewUrl && (
              <img
                src={primaryPreviewUrl}
                alt={`Disaster assessment frame for ${assessment.regionLabel}`}
                className="h-full w-full object-contain"
              />
            )}

            <div
              className="pointer-events-none absolute inset-0"
              aria-label="Detected object bounding boxes"
            >
              {assessment.objects.map((obj) => {
                const [xMin, yMin, xMax, yMax] = obj.bbox;
                const left = `${(xMin / 10).toFixed(2)}%`;
                const top = `${(yMin / 10).toFixed(2)}%`;
                const width = `${Math.max(2, (xMax - xMin) / 10).toFixed(2)}%`;
                const height = `${Math.max(2, (yMax - yMin) / 10).toFixed(2)}%`;
                const style = DAMAGE_BOX_STYLE[obj.damageLevel];

                return (
                  <div
                    key={obj.id}
                    style={{ left, top, width, height }}
                    className={`absolute rounded-sm border-2 ${style.border}`}
                  >
                    <span
                      className={`inline-block -translate-y-full rounded-t px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style.badgeBg} ${style.badgeText}`}
                    >
                      {obj.objectClass.replace("_", " ")} &bull;{" "}
                      {obj.damageLevel} ({Math.round(obj.confidence * 100)}%)
                      &bull; {obj.estimatedLat.toFixed(4)},
                      {obj.estimatedLng.toFixed(4)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Temporal Change Detection (Before vs. After) */}
      {assessment.multiTemporalChange?.hasComparison && (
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

          <p className="mt-2 text-sm text-slate-200">
            {assessment.multiTemporalChange.summary}
          </p>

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
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-300">
                Newly Flooded Zones
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-200">
                {assessment.multiTemporalChange.newlyFloodedZones.length > 0 ? (
                  assessment.multiTemporalChange.newlyFloodedZones.map(
                    (item, i) => <li key={`nf-${i}`}>{item}</li>
                  )
                ) : (
                  <li className="text-slate-400">None reported</li>
                )}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                Structural Damage Changes
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-200">
                {assessment.multiTemporalChange.structuralChanges.length > 0 ? (
                  assessment.multiTemporalChange.structuralChanges.map(
                    (item, i) => <li key={`sc-${i}`}>{item}</li>
                  )
                ) : (
                  <li className="text-slate-400">None reported</li>
                )}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-rose-300">
                Newly Blocked Roads
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-200">
                {assessment.multiTemporalChange.newlyBlockedRoads.length > 0 ? (
                  assessment.multiTemporalChange.newlyBlockedRoads.map(
                    (item, i) => <li key={`nb-${i}`}>{item}</li>
                  )
                ) : (
                  <li className="text-slate-400">None reported</li>
                )}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Georeferenced Detections Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900/90">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            Georeferenced object detections with WGS84 coordinates and positional error
          </caption>
          <thead>
            <tr className="border-b border-slate-700 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-300">
              <th scope="col" className="px-4 py-3">
                ID
              </th>
              <th scope="col" className="px-4 py-3">
                Class
              </th>
              <th scope="col" className="px-4 py-3">
                Damage
              </th>
              <th scope="col" className="px-4 py-3">
                Confidence
              </th>
              <th scope="col" className="px-4 py-3">
                Est. Latitude
              </th>
              <th scope="col" className="px-4 py-3">
                Est. Longitude
              </th>
              <th scope="col" className="px-4 py-3">
                Pos. Error
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-200">
            {assessment.objects.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-6 text-center text-slate-400"
                >
                  No objects detected in this pass.
                </td>
              </tr>
            ) : (
              assessment.objects.map((obj) => {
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
    </div>
  );
}
