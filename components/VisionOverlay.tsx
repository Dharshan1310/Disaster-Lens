"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Video,
} from "lucide-react";
import { DetectionsTable } from "@/components/DetectionsTable";
import { MultiTemporalChangeCard } from "@/components/MultiTemporalChangeCard";
import {
  DAMAGE_BOX_STYLE,
  drawDetectionsOnCanvas,
  exportAnnotatedWebm,
} from "@/lib/videoAnnotator";
import type { AssessmentResult } from "@/types/disaster";

interface VisionOverlayProps {
  assessment: AssessmentResult;
  primaryPreviewUrl: string | null;
  videoUrl: string | null;
  isVideo: boolean;
  beforePreviewUrl?: string | null;
}

/**
 * Displays annotated disaster imagery or synchronized video canvas overlays,
 * <=10m georeferencing benchmark KPIs, multi-temporal change cards, and detections.
 */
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
    const onStatic = () => syncOverlayCanvas(0);

    video.addEventListener("play", onPlay);
    video.addEventListener("loadeddata", onStatic);
    video.addEventListener("seeked", onStatic);
    video.addEventListener("pause", onStatic);

    if (video.readyState >= 2) syncOverlayCanvas(0);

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
      const webmBlob = await exportAnnotatedWebm(
        sourceVideo,
        assessment.objects
      );
      const dlUrl = URL.createObjectURL(webmBlob);
      const anchor = document.createElement("a");
      anchor.href = dlUrl;
      anchor.download = `${assessment.missionId.toLowerCase()}-annotated.webm`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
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

      {assessment.multiTemporalChange?.hasComparison && (
        <MultiTemporalChangeCard
          changeReport={assessment.multiTemporalChange}
          beforePreviewUrl={beforePreviewUrl}
          primaryPreviewUrl={primaryPreviewUrl}
        />
      )}

      <DetectionsTable objects={assessment.objects} />
    </div>
  );
}
