import { fileURLToPath } from 'node:url';
import { createMDX } from 'fumadocs-mdx/next';

/** @type {import('next').NextConfig} */
const config = {
  // 全部生成静态文件，不跑服务器代码。
  output: 'export',
  images: { unoptimized: true },
  // 上层还有明规应用的 lockfile；没有这一行，Next 会把那个目录当成自己的根目录。
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
};

export default createMDX()(config);
