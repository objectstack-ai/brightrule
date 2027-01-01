// The collector and the check before publishing, run as they are on a small repository of their own.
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

const README = '# 明规\n\n## 功能\n\n- **制度库**：第一版。\n\n## 问询方式\n\n在应用里提问要用企业版。\n\n## 部署\n\n不在网站上。\n';
const pageText = (title, order, body = '正文。') => `---\ntitle: ${title}\ndescription: 说明。\norder: ${order}\n---\n\n# ${title}\n\n${body}\n`;

/** A repository with this site, committed and pushed to an origin of its own. */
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
  put('apps/site/corrections.json', '{}');
  put('apps/site/content/start/index.md', pageText('首页', 0));
  put('apps/site/content/start/try.md', pageText('试用', 2, 'git clone https://github.com/objectstack-ai/brightrule.git'));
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
  const out = (path) => readFileSync(join(repo, 'apps/site/.collected', path), 'utf8');
  return { repo, git, put, push, run, out, has: (path) => existsSync(join(repo, 'apps/site/.collected', path)) };
}

test('before the first version: the documentation of the working tree, and it may be published', () => {
  const { run, out } = repository();
  assert.equal(run('collect.mjs').status, 0);
  assert.equal(JSON.parse(out('version.json')).shows, 'before-first');
  assert.match(out('docs/(start)/what.md'), /第一版/);
  assert.equal(run('check-released.mjs').status, 0);
});

test('once the version has a tag: its documentation, not that of main', () => {
  const { git, put, push, run, out } = repository();
  git('tag', 'v0.1.0');
  put('README.md', README.replace('第一版', '还没有发版'));
  push();
  git('tag', '-d', 'v0.1.0'); // As in CI, where the checkout has no tags.
  assert.equal(run('collect.mjs').status, 0);
  assert.equal(JSON.parse(out('version.json')).shows, 'released');
  assert.match(out('docs/(start)/what.md'), /第一版/);
  assert.match(out('docs/(start)/try.md'), /git clone --branch v0\.1\.0 /);
  assert.equal(run('check-released.mjs').status, 0);
});

test('once any version has a tag: a version without one may not be published', () => {
  const { git, put, push, run, out } = repository();
  git('tag', 'v0.1.0');
  put('package.json', '{ "version": "0.2.0" }');
  push();
  assert.equal(run('collect.mjs').status, 0);
  assert.equal(JSON.parse(out('version.json')).shows, 'working-tree');
  assert.equal(run('check-released.mjs').status, 1);
});

test('a repository that does not answer is not one without versions', () => {
  const { git, run } = repository();
  git('remote', 'set-url', 'origin', join(tmpdir(), 'no-such-repository.git'));
  assert.equal(run('collect.mjs').status, 1);
});

test('an area without a page is left out, and appears with its first page', () => {
  const empty = repository();
  assert.equal(empty.run('collect.mjs', '--next').status, 0);
  assert.deepEqual(JSON.parse(empty.out('docs/meta.json')).pages, ['(start)']);
  const filled = repository({ 'apps/site/content/run/install.md': pageText('安装', 1) });
  assert.equal(filled.run('collect.mjs', '--next').status, 0);
  assert.deepEqual(JSON.parse(filled.out('docs/meta.json')).pages, ['(start)', '(run)']);
  assert.deepEqual(JSON.parse(filled.out('docs/(run)/meta.json')).pages, ['run/install']);
  assert.ok(filled.has('docs/(run)/run/install.md'));
});

test('the manual: chapters of the book in its order, pages in theirs, links between them', () => {
  const { run, out } = repository({
    'src/docs/brightrule_admin_external_rules.md': pageText('外部法规', 2),
    'src/docs/brightrule_admin_register.md': pageText('制度台账', 1, '见[外部法规](./brightrule_admin_external_rules.md#录入)和[自述](../../README.md)。'),
    'src/docs/brightrule_staff_ask.md': pageText('问制度', 1),
    'src/books/user-manual.book.ts': `groups: [
      { key: 'admin', label: '制度管理员手册', order: 2, include: 'brightrule_admin_*' },
      { key: 'staff', label: '员工手册', order: 1, include: 'brightrule_staff_*' },
      { key: 'later', label: '还没有页', order: 3, include: 'brightrule_later_*' },
    ]`,
  });
  const { status, text } = run('collect.mjs', '--next');
  assert.equal(status, 0, text);
  assert.deepEqual(JSON.parse(out('docs/(manual)/meta.json')).pages, ['staff', 'admin']);
  assert.deepEqual(JSON.parse(out('docs/(manual)/admin/meta.json')), { title: '制度管理员手册', pages: ['register', 'external-rules'] });
  const register = out('docs/(manual)/admin/register.md');
  assert.match(register, /\]\(\/docs\/admin\/external-rules#录入\)/);
  assert.match(register, /\]\(https:\/\/github\.com\/objectstack-ai\/brightrule\/blob\/main\/README\.md\)/);
  assert.doesNotMatch(register, /^# /m);
});

test('it stops when a text is not where it reads it', () => {
  for (const files of [
    { 'README.md': README.replace('## 功能', '## 特点') },
    { 'src/docs/brightrule_staff_ask.md': pageText('问制度', 1) }, // no book
    { 'src/docs/ask.md': pageText('问制度', 1) },
    { 'apps/site/content/start/try.md': '没有开头' },
    { 'apps/site/content/elsewhere/page.md': pageText('页', 1) },
  ]) assert.equal(repository(files).run('collect.mjs', '--next').status, 1, Object.keys(files)[0]);
});
