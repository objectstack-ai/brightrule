import { defineConfig, defineDocs } from 'fumadocs-mdx/config';

// scripts/collect.mjs 从手册和 README 写出来的，不进 git。
export const docs = defineDocs({ dir: '.collected/docs', docs: { postprocess: { includeProcessedMarkdown: true } } });

export default defineConfig();
