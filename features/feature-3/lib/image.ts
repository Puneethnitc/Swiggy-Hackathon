const MAX_DATA_URL_CHARS = 780_000;

export async function compressImageFile(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP photo.");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("Photo is larger than 12 MB. Choose a smaller image.");
  }
  const bitmap = await createImageBitmap(file);
  const maxEdge = 1024;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the photo on this device.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const qualities = [0.72, 0.6, 0.48, 0.36, 0.28];
  for (const quality of qualities) {
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if (dataUrl.length <= MAX_DATA_URL_CHARS) return dataUrl;
  }
  throw new Error(
    "Photo is still too large after compression. Choose a smaller or simpler image.",
  );
}
