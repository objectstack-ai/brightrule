// 文档取自哪里：已发布版本的标签，或者当前的工作目录。
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** README 里「## heading」一节的起止位置；没有这一节时是 undefined。 */
export const sectionOf = (text, heading) => {
  const title = `\n## ${heading}\n`;
  const start = text.indexOf(title);
  if (start < 0) return undefined;
  // 代码块里以 ## 开头的行是 shell 注释，不是下一节。
  let code = false;
  let end = start + title.length;
  for (const line of text.slice(end).split('\n')) {
    if (line.startsWith('```')) code = !code;
    if (!code && line.startsWith('## ')) break;
    end += line.length + 1;
  }
  return { start: start + title.length, end: Math.min(end, text.length) };
};

/** 远程仓库有没有匹配的标签。问不到就报错，不当成没有。 */
const tagsLike = (repo, pattern, fail) => {
  const { status } = spawnSync('git', ['ls-remote', '--exit-code', 'origin', pattern], { cwd: repo, stdio: ['ignore', 'ignore', 'inherit'] });
  // 2：仓库答复了，没有这样的标签。
  if (status !== 0 && status !== 2) fail(`问不到远程仓库有没有标签 ${pattern}`);
  return status === 0;
};
export const hasReleases = (repo, fail) => tagsLike(repo, 'refs/tags/v[0-9]*', fail);

/**
 * package.json 里的版本就是最新发布的版本：只有发版的 PR 改它，合并后打标签。标签还没有时（第一次发版之前，或发版的 PR 还开着），用当前的工作目录。
 */
export function documented(repo, { next, corrections, fail }) {
  const { version } = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
  const tag = `v${version}`;
  const working = { version, tag, released: false, from: repo };
  if (next) return working;

  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 });
  const has = (commit) => spawnSync('git', ['cat-file', '-e', `${commit}^{commit}`], { cwd: repo, stdio: 'ignore' }).status === 0;
  // CI 只取一个提交；完整的克隆不能被变成浅克隆。
  const depth = git('rev-parse', '--is-shallow-repository').trim() === 'true' ? ['--depth', '1'] : [];
  if (!has(`refs/tags/${tag}`)) {
    if (!tagsLike(repo, `refs/tags/${tag}`, fail)) return working;
    git('fetch', ...depth, 'origin', `refs/tags/${tag}:refs/tags/${tag}`);
  }

  const from = mkdtempSync(join(tmpdir(), 'brightrule-released-'));
  process.on('exit', () => rmSync(from, { recursive: true, force: true }));
  const unpack = (commit, ...paths) => execFileSync('tar', ['-x', '-C', from], { input: execFileSync('git', ['archive', commit, '--', ...paths], { cwd: repo, maxBuffer: 1 << 28 }) });
  unpack(tag);
  for (const [commit, paths] of Object.entries(corrections[version] ?? {})) {
    if (!has(commit)) git('fetch', ...depth, 'origin', commit);
    for (const path of paths) {
      const [file, heading] = path.split('#');
      if (!heading) {
        unpack(commit, file);
        continue;
      }
      const text = readFileSync(join(from, file), 'utf8');
      const corrected = git('show', `${commit}:${file}`);
      const old = sectionOf(text, heading) ?? fail(`corrections.json：${tag} 的 ${file} 没有「${heading}」一节`);
      const now = sectionOf(corrected, heading) ?? fail(`corrections.json：${commit} 的 ${file} 没有「${heading}」一节`);
      writeFileSync(join(from, file), text.slice(0, old.start) + corrected.slice(now.start, now.end) + text.slice(old.end));
    }
  }
  return { version, tag, released: true, from };
}
