import { fileURLToPath } from 'node:url';
import { createMDX } from 'fumadocs-mdx/next';

/** @type {import('next').NextConfig} */
const config = {
  // Plain files, no server.
  output: 'export',
  images: { unoptimized: true },
  // A lockfile of BrightRule is above this directory. Without this line Next takes it for its own.
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
};

export default createMDX()(config);
