import { sha256Hex } from "@/shared/lib/hash";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_DIMENSION,
} from "@/features/feature-1/lib/constants";

export interface PreparedMenuImage {
  dataUrl: string;
  hash: string;
  bytes: number;
  width: number;
  height: number;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This image could not be read. Try a JPG or PNG photo."));
    };
    image.src = url;
  });
}

function draw(image: HTMLImageElement, longestSide: number): HTMLCanvasElement {
  const sourceWidth = image.naturalWidth;
  const sourceHeight = image.naturalHeight;
  if (!sourceWidth || !sourceHeight) throw new Error("This photo has no image data.");
  const scale = Math.min(1, longestSide / Math.max(sourceWidth, sourceHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sourceWidth * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image compression is unavailable in this browser.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("The photo could not be compressed.")),
      "image/jpeg",
      quality,
    );
  });
}

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The compressed photo could not be read."));
    reader.readAsDataURL(blob);
  });
}

export async function prepareMenuImage(
  file: File,
  onProgress: (progress: number) => void = () => {},
): Promise<PreparedMenuImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a photo of the mess menu, not another file type.");
  }
  onProgress(8);
  const image = await loadImage(file);
  let longestSide = MAX_IMAGE_DIMENSION;

  for (let resizeRound = 0; resizeRound < 4; resizeRound += 1) {
    const canvas = draw(image, longestSide);
    onProgress(25 + resizeRound * 10);
    const qualities = resizeRound === 0 ? [0.82, 0.68, 0.54] : [0.6, 0.45];
    for (const quality of qualities) {
      const blob = await encode(canvas, quality);
      if (blob.size <= MAX_IMAGE_BYTES) {
        onProgress(78);
        const [dataUrl, hash] = await Promise.all([
          readDataUrl(blob),
          blob.arrayBuffer().then(sha256Hex),
        ]);
        onProgress(100);
        return {
          dataUrl,
          hash,
          bytes: blob.size,
          width: canvas.width,
          height: canvas.height,
        };
      }
    }
    longestSide = Math.max(640, Math.floor(longestSide * 0.75));
    if (longestSide === 640 && resizeRound < 2) longestSide = 639;
  }
  throw new Error("This photo is too detailed to compress. Try a closer, simpler shot.");
}
