import { GRID_SIZE } from './mask.js';

export const COMPACT_GRID_SIZE = 32;
export const COMPACT_BYTE_LENGTH = (COMPACT_GRID_SIZE * COMPACT_GRID_SIZE) / 8; // 128 bytes

const B64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Pure TypeScript Base64 encoder for Uint8Array (zero DOM / Node Buffer dependency).
 */
export function bytesToBase64(bytes: Uint8Array): string {
  let result = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i]!;
    const b1 = i + 1 < len ? bytes[i + 1]! : 0;
    const b2 = i + 2 < len ? bytes[i + 2]! : 0;

    result += B64_CHARS.charAt(b0 >> 2);
    result += B64_CHARS.charAt(((b0 & 3) << 4) | (b1 >> 4));
    result +=
      i + 1 < len
        ? B64_CHARS.charAt(((b1 & 15) << 2) | (b2 >> 6))
        : '=';
    result += i + 2 < len ? B64_CHARS.charAt(b2 & 63) : '=';
  }
  return result;
}

/**
 * Pure TypeScript Base64 decoder returning Uint8Array.
 */
export function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/[^A-Za-z0-9+/]/g, '');
  const len = clean.length;
  const byteLen = Math.floor((len * 3) / 4);
  const bytes = new Uint8Array(byteLen);

  let bIdx = 0;
  for (let i = 0; i < len; i += 4) {
    const c0 = B64_CHARS.indexOf(clean.charAt(i));
    const c1 = B64_CHARS.indexOf(clean.charAt(i + 1));
    const c2 = i + 2 < len ? B64_CHARS.indexOf(clean.charAt(i + 2)) : 0;
    const c3 = i + 3 < len ? B64_CHARS.indexOf(clean.charAt(i + 3)) : 0;

    if (bIdx < byteLen) bytes[bIdx++] = (c0 << 2) | (c1 >> 4);
    if (bIdx < byteLen && c2 >= 0)
      bytes[bIdx++] = ((c1 & 15) << 4) | (c2 >> 2);
    if (bIdx < byteLen && c3 >= 0) bytes[bIdx++] = ((c2 & 3) << 6) | c3;
  }

  return bytes;
}

/**
 * Downsamples a 256x256 binary mask to a 32x32 bit-packed Uint8Array (128 bytes).
 * Each 8x8 block is represented by 1 bit (1 if >= 16 pixels are paper).
 */
export function downsampleToCompactMask(mask256: Uint8Array): Uint8Array {
  const compact = new Uint8Array(COMPACT_BYTE_LENGTH);
  const block = GRID_SIZE / COMPACT_GRID_SIZE; // 8

  for (let cy = 0; cy < COMPACT_GRID_SIZE; cy++) {
    for (let cx = 0; cx < COMPACT_GRID_SIZE; cx++) {
      let count = 0;
      const startX = cx * block;
      const startY = cy * block;

      for (let dy = 0; dy < block; dy++) {
        for (let dx = 0; dx < block; dx++) {
          if (mask256[(startY + dy) * GRID_SIZE + (startX + dx)]! > 0) {
            count++;
          }
        }
      }

      // Bit index 0..1023
      const bitIndex = cy * COMPACT_GRID_SIZE + cx;
      const byteIndex = Math.floor(bitIndex / 8);
      const bitOffset = 7 - (bitIndex % 8);

      // If at least 1/4 of block (16/64) has paper, mark as 1
      if (count >= 16) {
        compact[byteIndex]! |= 1 << bitOffset;
      }
    }
  }

  return compact;
}

/**
 * Encodes a 256x256 mask into a 128-byte Base64 string for lightweight Redis/HTTP payloads.
 */
export function encodeCompactMaskBase64(mask256: Uint8Array): string {
  const compact = downsampleToCompactMask(mask256);
  return bytesToBase64(compact);
}

/**
 * Decodes a 128-byte Base64 string back into a 32x32 binary grid (Uint8Array of size 1024).
 */
export function decodeCompactMaskToGrid(base64: string): Uint8Array {
  const bytes = base64ToBytes(base64);
  const grid = new Uint8Array(COMPACT_GRID_SIZE * COMPACT_GRID_SIZE);

  for (let i = 0; i < grid.length; i++) {
    const byteIndex = Math.floor(i / 8);
    const bitOffset = 7 - (i % 8);
    if (byteIndex < bytes.length) {
      grid[i] = (bytes[byteIndex]! & (1 << bitOffset)) !== 0 ? 1 : 0;
    }
  }

  return grid;
}
