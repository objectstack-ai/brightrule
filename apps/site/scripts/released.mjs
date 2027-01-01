// The files whose text the documentation shows: those of the released version, or those of this working tree.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The text of the section "## heading" of a README: where it starts and ends, or undefined. */
export const sectionOf = (text, heading) => {
  const title = `\n## ${heading}\n`;
  const start = text.indexOf(title);
  if (start < 0) return undefined;
  // A line that starts with ## inside a code block is a comment of the shell, not the next section.
  let code = false;
  let end = start + title.length;
  for (const line of text.slice(end).split('\n')) {
    if (line.startsWith('```')) code = !code;
    if (!code && line.startsWith('## ')) break;
    end += line.length + 1;
  }
  return { start: start + title.length, end: Math.min(end, text.length) };
};

/**
 * Which text the documentation shows, as `shows`:
 *
 *   released      the version in package.json, as its tag has it, with the corrections of corrections.json
 *   before-first  this working tree: no version has a tag yet, so there is nothing else to show
 *   working-tree  this working tree: asked for with --next, or other versions have a tag and this one does not (the pull request of a release)
 *
 * The first two may be published. See check-released.mjs.
 */
export function documented(repo, { next, corrections, fail }) {
  const { version } = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
  const tag = `v${version}`;
  const here = (shows) => ({ version, tag, shows, released: false, from: repo });
  if (next) return here('working-tree');

  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 });
  const has = (commit) => spawnSync('git', ['cat-file', '-e', `${commit}^{commit}`], { cwd: repo }).status === 0;
  // CI checks out one commit alone. A complete clone must not become a shallow one.
  const depth = git('rev-parse', '--is-shallow-repository').trim() === 'true' ? ['--depth', '1'] : [];
  if (!has(`refs/tags/${tag}`)) {
    const { status, stdout } = spawnSync('git', ['ls-remote', '--tags', '--refs', 'origin'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    // No answer says nothing about the tags, and must not pass for "no version yet".
    if (status !== 0) fail('cannot ask the repository which versions have a tag');
    const tags = [...stdout.matchAll(/\trefs\/tags\/(.+)$/gm)].map(([, name]) => name);
    if (!tags.includes(tag)) return here(tags.some((name) => /^v\d+\.\d+\.\d+/.test(name)) ? 'working-tree' : 'before-first');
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
      const old = sectionOf(text, heading) ?? fail(`corrections.json: ${file} of ${tag} has no section "${heading}"`);
      const now = sectionOf(corrected, heading) ?? fail(`corrections.json: ${file} of ${commit} has no section "${heading}"`);
      writeFileSync(join(from, file), text.slice(0, old.start) + corrected.slice(now.start, now.end) + text.slice(old.end));
    }
  }
  return { version, tag, shows: 'released', released: true, from };
}
