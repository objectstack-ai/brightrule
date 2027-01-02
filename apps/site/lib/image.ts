import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** `public/` 里一张图片的宽和高，写在 `<img>` 上，图片下载完之前就占好位置。图片存成无损 WebP。 */
export function sizeOf(path: string): { width: number; height: number } {
  const file = readFileSync(join(process.cwd(), 'public', path));
  if (file.toString('latin1', 8, 16) !== 'WEBPVP8L') throw new Error(`${path} 不是无损 WebP`);
  const bits = file.readUInt32LE(21);
  return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
}
