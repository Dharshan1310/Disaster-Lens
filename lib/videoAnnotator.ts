import type { DamageLevel, DetectedObject } from "@/types/disaster";

const BBOX_NORMALIZED_MAX = 1000;
const VIDEO_EXPORT_FPS = 24;
const MAX_VIDEO_EXPORT_MS = 15_000;
const MIN_BOX_PX = 12;
const RECORDER_TIMESLICE_MS = 100;

/** High-contrast styling tokens keyed by severity level. */
export const DAMAGE_BOX_STYLE: Record<
  DamageLevel,
  {
    border: string;
    badgeBg: string;
    badgeText: string;
    strokeHex: string;
    textHex: string;
  }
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

/**
 * Draws georeferenced bounding boxes, severity badges, and WGS84 coordinates
 * onto a 2D canvas synchronized with a playing disaster video.
 */
export function drawDetectionsOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  objects: DetectedObject[],
  pulsePhase = 0
): void {
  const pulseAlpha = 0.12 + 0.08 * Math.sin(pulsePhase);
  ctx.lineWidth = Math.max(2, Math.round(width / 360));
  ctx.font = `bold ${Math.max(11, Math.round(width / 68))}px ui-sans-serif, system-ui, sans-serif`;

  for (const obj of objects) {
    const [xMin, yMin, xMax, yMax] = obj.bbox;
    const x = (xMin / BBOX_NORMALIZED_MAX) * width;
    const y = (yMin / BBOX_NORMALIZED_MAX) * height;
    const w = Math.max(
      MIN_BOX_PX,
      ((xMax - xMin) / BBOX_NORMALIZED_MAX) * width
    );
    const h = Math.max(
      MIN_BOX_PX,
      ((yMax - yMin) / BBOX_NORMALIZED_MAX) * height
    );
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

/**
 * Composites video frames and bounding-box overlays onto an offscreen canvas
 * and exports a downloadable `.webm` blob via MediaRecorder.
 */
export async function exportAnnotatedWebm(
  sourceVideo: HTMLVideoElement,
  objects: DetectedObject[]
): Promise<Blob> {
  const width = sourceVideo.videoWidth || 960;
  const height = sourceVideo.videoHeight || 540;

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = width;
  exportCanvas.height = height;
  const ctx = exportCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable.");
  }

  const stream = exportCanvas.captureStream(VIDEO_EXPORT_FPS);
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

  recorder.start(RECORDER_TIMESLICE_MS);
  await sourceVideo.play();

  let phase = 0;
  const drawFrame = () => {
    if (sourceVideo.ended || sourceVideo.paused) {
      if (recorder.state === "recording") recorder.stop();
      return;
    }
    phase += 0.12;
    ctx.drawImage(sourceVideo, 0, 0, width, height);
    drawDetectionsOnCanvas(ctx, width, height, objects, phase);
    requestAnimationFrame(drawFrame);
  };
  requestAnimationFrame(drawFrame);

  const timeoutId = window.setTimeout(() => {
    if (!sourceVideo.paused) sourceVideo.pause();
    if (recorder.state === "recording") recorder.stop();
  }, MAX_VIDEO_EXPORT_MS);

  const webmBlob = await recordingDone;
  window.clearTimeout(timeoutId);
  sourceVideo.loop = wasLooping;
  return webmBlob;
}
