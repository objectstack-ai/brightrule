// 上传之前：out/ 里的文档属于一个已经发布的版本。
// 明规第一次发版之前没有版本标签，这时放行，网站显示 main 上的文档。有了第一个标签，这项检查就自动生效。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hasReleases } from './released.mjs';

const fail = (message) => {
  console.error(`check-released: ${message}`);
  process.exit(1);
};
const { version, released } = JSON.parse(readFileSync(new URL('../.collected/version.json', import.meta.url), 'utf8'));
if (released) console.log(`check-released: 文档属于 ${version}`);
else if (hasReleases(fileURLToPath(new URL('../../..', import.meta.url)), fail)) fail(`out/ 里是还没发布的文档，或者 v${version} 还没有标签。有了标签后重新运行 pnpm build。`);
else console.log('check-released: 明规还没有发过版，发布 main 上的文档');
