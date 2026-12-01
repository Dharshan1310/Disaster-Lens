export interface CompressedMediaResult {
  file: File;
  previewUrl: string;
  videoUrl: string | null;
  isVideo: boolean;
  originalName: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

const MAX_DIMENSION_PX = 1024;
const JPEG_QUALITY = 0.8;

async function extractVideoRepresentativeFrame(
  videoFile: File
): Promise<CompressedMediaResult> {
  const videoUrl = URL.createObjectURL(videoFile);
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  video.src = videoUrl;

  await new Promise<void>((resolve, reject) => {
    const onLoadedData = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Could not decode uploaded video file."));
    };
    const cleanup = () => {
      video.removeEventListener("loadeddata", onLoadedData);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("loadeddata", onLoadedData);
    video.addEventListener("error", onError);
  });

  const seekTarget =
    Number.isFinite(video.duration) && video.duration > 0.4
      ? Math.min(1.0, video.duration * 0.25)
      : 0;

  if (seekTarget > 0) {
    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener("seeked", onSeeked);
        resolve();
      };
      video.addEventListener("seeked", onSeeked);
      video.currentTime = seekTarget;
    });
  }

  const rawW = video.videoWidth || 1280;
  const rawH = video.videoHeight || 720;
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(rawW, rawH));
  const targetWidth = Math.max(1, Math.round(rawW * scale));
  const targetHeight = Math.max(1, Math.round(rawH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable for video frame extraction.");
  }
  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
  );
  if (!blob) {
    throw new Error("Failed to encode extracted video frame.");
  }

  const baseName = videoFile.name.replace(/\.[^.]+$/, "") || "video-frame";
  const frameFile = new File([blob], `${baseName}-frame.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });

  return {
    file: frameFile,
    previewUrl: URL.createObjectURL(frameFile),
    videoUrl,
    isVideo: true,
    originalName: videoFile.name,
    originalBytes: videoFile.size,
    compressedBytes: frameFile.size,
    width: targetWidth,
    height: targetHeight,
    wasCompressed: true,
  };
}

export async function compressDisasterMedia(
  file: File
): Promise<CompressedMediaResult> {
  const originalBytes = file.size;

  if (file.type.startsWith("video/")) {
    return extractVideoRepresentativeFrame(file);
  }

  if (!file.type.startsWith("image/")) {
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      videoUrl: null,
      isVideo: false,
      originalName: file.name,
      originalBytes,
      compressedBytes: originalBytes,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    MAX_DIMENSION_PX / Math.max(bitmap.width, bitmap.height)
  );
  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      videoUrl: null,
      isVideo: false,
      originalName: file.name,
      originalBytes,
      compressedBytes: originalBytes,
      width: bitmap.width,
      height: bitmap.height,
      wasCompressed: false,
    };
  }

  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
  );

  if (!blob) {
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      videoUrl: null,
      isVideo: false,
      originalName: file.name,
      originalBytes,
      compressedBytes: originalBytes,
      width: targetWidth,
      height: targetHeight,
      wasCompressed: false,
    };
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "frame";
  const compressedFile = new File([blob], `${baseName}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });

  return {
    file: compressedFile,
    previewUrl: URL.createObjectURL(compressedFile),
    videoUrl: null,
    isVideo: false,
    originalName: file.name,
    originalBytes,
    compressedBytes: compressedFile.size,
    width: targetWidth,
    height: targetHeight,
    wasCompressed: true,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
