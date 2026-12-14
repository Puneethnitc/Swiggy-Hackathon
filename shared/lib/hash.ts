/**
 * SHA-256 helper used for image-based scan caching. Uses Web Crypto so it
 * works in both the browser and the Node runtime.
 */

export async function sha256Hex(
  input: string | ArrayBuffer | ArrayBufferView,
): Promise<string> {
  let bytes: Uint8Array<ArrayBuffer>;
  if (typeof input === "string") {
    bytes = new TextEncoder().encode(input);
  } else if (input instanceof ArrayBuffer) {
    bytes = new Uint8Array(input);
  } else {
    bytes = new Uint8Array(
      new Uint8Array(input.buffer, input.byteOffset, input.byteLength),
    );
  }
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
