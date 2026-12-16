export const MAX_IMAGE_DIMENSION = 1600;
// Base64 + Server Action envelope stays below Next.js's default 1 MB limit.
export const MAX_IMAGE_BYTES = 640 * 1024;
export const MAX_DATA_URL_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 64;
export const SCAN_CACHE_LIMIT = 20;
export const SCAN_HISTORY_LIMIT = 5;
export const SCAN_RESULT_VERSION = 2 as const;
