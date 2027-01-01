// 收集脚本和发布前的检查。每个测试新建一个小仓库，在里面照实际的用法运行脚本。
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const CLONE = 'git clone https://github.com/objectstack-ai/brightrule.git';
const README = `# 明规

> **预览版**：先试用。

## 功能

- **制度库**：第一版，见[许可证](LICENSE)。

## 问询方式

在应用里提问要用企业版。

## 用示例集团试用

\`\`\`bash
## 这是注释，不是下一节
${CLONE}
\`\`\`

## 部署

不在网站上。
`;
const BOOK = 'src/books/user-manual.book.ts';
const book = (...chapters) => `groups: [\n${chapters.map(([name, label, order]) => `  { key: '${name}', label: '${label}', order: ${order}, include: 'brightrule_${name}_*' },\n`).join('')}]`;
const manual = (title, order, body = '正文。') => `---\ntitle: ${title}\ndescription: 说明。\norder: ${order}\n---\n\n# ${title}\n\n${body}\n`;

/** 带着这个网站的脚本的仓库，已经提交并推送到它自己的远程仓库。 */
function repository(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'brightrule-site-test-'));
  made.push(root);
  const repo = join(root, 'repo');
  const git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args], { cwd: repo, stdio: 'pipe', encoding: 'utf8' });
  const put = (path, text) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  };
  put('package.json', '{ "version": "0.1.0" }');
  put('README.md', README);
  put('LICENSE', 'AGPL');
  put('apps/site/corrections.json', '{}');
  put('apps/site/content/index.md', '---\ntitle: 首页\ndescription: 说明。\n---\n\n正文。\n');
  for (const name of ['collect.mjs', 'released.mjs', 'check-released.mjs']) cpSync(join(site, 'scripts', name), join(repo, 'apps/site/scripts', name));
  for (const [path, text] of Object.entries(files)) put(path, text);
  execFileSync('git', ['init', '-q', '--bare', join(root, 'origin.git')]);
  git('init', '-q', '-b', 'main');
  git('remote', 'add', 'origin', join(root, 'origin.git'));
  const push = () => {
    git('add', '-A');
    git('commit', '-q', '--allow-empty', '-m', 'x');
    git('push', '-q', 'origin', 'main', '--tags');
  };
  push();
  const run = (script, ...args) => {
    const { status, stdout, stderr } = spawnSync('node', [join(repo, 'apps/site/scripts', script), ...args], { cwd: repo, encoding: 'utf8' });
    return { status, text: stdout + stderr };
  };
  const collected = (path) => join(repo, 'apps/site/.collected', path);
  return {
    git,
    put,
    push,
    collect: (...args) => run('collect.mjs', ...args),
    mayPublish: () => run('check-released.mjs'),
    out: (path) => readFileSync(collected(path), 'utf8'),
    json: (path) => JSON.parse(readFileSync(collected(path), 'utf8')),
    has: (path) => existsSync(collected(path)),
  };
}
const passes = ({ status, text }) => assert.equal(status, 0, text);
/** 因为这个原因停下，而不是因为别的错误。 */
const stops = ({ status, text }, reason) => {
  assert.equal(status, 1, text);
  assert.match(text, reason);
};

test('第一次发版之前：显示当前目录里的文档，允许发布', () => {
  const { collect, mayPublish, out, json } = repository();
  passes(collect());
  assert.deepEqual(json('version.json'), { version: '0.1.0', released: false });
  assert.match(out('docs/(start)/what.md'), /第一版/);
  assert.match(out('docs/(start)/what.md'), /\]\(https:\/\/github\.com\/objectstack-ai\/brightrule\/blob\/main\/LICENSE\)/);
  assert.ok(out('docs/(start)/try.md').includes(`\n${CLONE}\n`));
  passes(mayPublish());
});

test('这个版本有了标签：显示标签里的文档，不是 main 上的', () => {
  const { git, put, push, collect, mayPublish, out, json } = repository();
  git('tag', 'v0.1.0');
  put('README.md', README.replace('第一版', '还没有发版'));
  push();
  git('tag', '-d', 'v0.1.0'); // 和 CI 一样：检出的仓库里没有标签
  passes(collect());
  assert.deepEqual(json('version.json'), { version: '0.1.0', released: true });
  assert.match(out('docs/(start)/what.md'), /第一版/);
  assert.match(out('docs/(start)/what.md'), /\/blob\/v0\.1\.0\/LICENSE\)/);
  assert.match(out('docs/(start)/try.md'), /git clone --branch v0\.1\.0 /);
  passes(mayPublish());

  passes(collect('--next'));
  assert.match(out('docs/(start)/what.md'), /还没有发版/);
  stops(mayPublish(), /还没发布的文档/);
});

test('corrections.json：已发布的文档只换掉写明的那一节', () => {
  const { git, put, push, collect, out } = repository();
  git('tag', 'v0.1.0');
  put('README.md', README.replace('第一版', '更正过').replace('企业版', '还没有发版的说法'));
  push();
  put('apps/site/corrections.json', JSON.stringify({ '0.1.0': { [git('rev-parse', 'HEAD').trim()]: ['README.md#功能'] } }));
  passes(collect());
  assert.match(out('docs/(start)/what.md'), /更正过/);
  assert.match(out('docs/(start)/what.md'), /提问要用企业版/);
});

test('发过版之后，还没有标签的版本不能发布', () => {
  const { git, put, push, collect, mayPublish, json } = repository();
  git('tag', 'v0.1.0');
  put('package.json', '{ "version": "0.2.0" }');
  push();
  passes(collect());
  assert.deepEqual(json('version.json'), { version: '0.2.0', released: false });
  stops(mayPublish(), /v0\.2\.0 还没有标签/);
});

test('问不到远程仓库时停下，不当成没有标签', () => {
  const { git, collect, mayPublish } = repository();
  passes(collect());
  git('remote', 'set-url', 'origin', join(tmpdir(), 'no-such-repository.git'));
  stops(collect(), /问不到远程仓库/);
  passes(collect('--next'));
  stops(mayPublish(), /问不到远程仓库/);
});

test('预览版提示取自 README 顶部，去掉后网站上也没有', () => {
  const now = repository();
  passes(now.collect('--next'));
  assert.equal(now.json('home.json').notice, '预览版：先试用。');
  assert.match(now.out('docs/(start)/index.md'), /^> \*\*预览版\*\*/m);
  const later = repository({ 'README.md': README.replace('> **预览版**：先试用。\n\n', '') });
  passes(later.collect('--next'));
  assert.equal(later.json('home.json').notice, '');
  assert.doesNotMatch(later.out('docs/(start)/index.md'), /预览版/);
});

test('手册：章的顺序与应用相同，页按 order 排，页间链接能用；没有手册时不显示这个区', () => {
  const empty = repository();
  passes(empty.collect('--next'));
  assert.deepEqual(empty.json('docs/meta.json').pages, ['(start)']);

  const { collect, out, json, has } = repository({
    'src/docs/brightrule_admin_external_rules.md': manual('外部法规', 2),
    'src/docs/brightrule_admin_register.md': manual('制度台账', 1, '见[外部法规](./brightrule_admin_external_rules.md#录入)、[自述](../../README.md)和[台账](/_console/apps/brightrule)。'),
    'src/docs/brightrule_staff_ask.md': manual('问制度', 1),
    [BOOK]: book(['admin', '制度管理员手册', 1], ['staff', '员工手册', 0]),
  });
  passes(collect('--next'));
  assert.deepEqual(json('docs/meta.json').pages, ['(start)', '(manual)']);
  assert.deepEqual(json('docs/(manual)/meta.json').pages, ['staff', 'admin']);
  assert.deepEqual(json('docs/(manual)/admin/meta.json'), { title: '制度管理员手册', pages: ['register', 'external-rules'] });
  assert.ok(has('docs/(manual)/staff/ask.md'));
  const register = out('docs/(manual)/admin/register.md');
  assert.ok(register.includes('见[外部法规](/docs/admin/external-rules#录入)、[自述](https://github.com/objectstack-ai/brightrule/blob/main/README.md)和台账。'));
  assert.doesNotMatch(register, /^# /m); // 标题由网站显示，不写两遍
});

test('文字不在原来的地方时停下', () => {
  const ask = { 'src/docs/brightrule_staff_ask.md': manual('问制度', 1) };
  const staff = ['staff', '员工手册', 0];
  for (const [files, reason] of [
    [{ 'README.md': README.replace('## 功能', '## 特点') }, /README\.md 没有「功能」一节/],
    [{ 'README.md': README.replace('(LICENSE)', '(LICENCE)') }, /LICENCE 指向的文件不存在/],
    [{ 'src/docs/ask.md': manual('问制度', 1) }, /src\/docs\/ask\.md：文件名应当像/],
    [{ 'src/docs/brightrule_staff_ask.md': '没有开头' }, /没有标题和说明/],
    [{ 'src/docs/brightrule_staff_ask.md': manual('问制度', 1).replace('order: 1\n', '') }, /没有 order/],
    [{ ...ask, [BOOK]: book() }, /没有 brightrule_staff_\* 这一章/],
    [{ ...ask, [BOOK]: book(staff, ['later', '还没有页', 1]) }, /没有名为 brightrule_later_\* 的页面/],
    [{ 'apps/site/content/run/not-in-the-menu.md': manual('页', 1) }, /content\/run\/not-in-the-menu\.md 没有排进目录/],
  ]) stops(repository(files).collect('--next'), reason);
});
