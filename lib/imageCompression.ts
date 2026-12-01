export interface CompressedMediaResult {
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

const MAX_DIMENSION_PX = 1024;
const JPEG_QUALITY = 0.8;

export async function compressDisasterMedia(
  file: File
): Promise<CompressedMediaResult> {
  const originalBytes = file.size;

  if (!file.type.startsWith("image/")) {
    return {
      file,
      previewUrl: URL.createObjectURL(file),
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
