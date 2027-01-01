// Collects what the site shows from the files that own it, so that nothing is written twice:
//
//   node scripts/collect.mjs          the documentation of the released version, as its tag has it, with the corrections of corrections.json;
//                                     that of this working tree while no version has a tag
//   node scripts/collect.mjs --next   the documentation as it stands in this working tree
//
//   src/docs/*.md     the manual inside the app       → /docs/<chapter>/<page>, from brightrule_<chapter>_<page>.md
//   src/books/        the names and the order of its chapters
//   README.md         what BrightRule does            → /docs/what
//   content/<area>/   the pages only the site has     → content/start/ at /docs, the others at /docs/<area>/<page>
//   docs/images/      the screenshots, if there are any → /images
//
// An area or a chapter that has no page is left out. It appears with its first page.
// It stops with a message when a file no longer has the shape it reads. A page that is quietly missing would be worse.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { documented, sectionOf } from './released.mjs';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '../..');
const out = join(site, '.collected');
const fail = (message) => {
  console.error(`collect: ${message}`);
  process.exit(1);
};
const { version, tag, shows, released, from: shown } = documented(repo, {
  next: process.argv.includes('--next'),
  corrections: JSON.parse(readFileSync(join(site, 'corrections.json'), 'utf8')),
  fail,
});
const github = 'https://github.com/objectstack-ai/brightrule';

/** A file of the version that the documentation describes. */
const read = (path) => readFileSync(join(shown, path), 'utf8');
const list = (path) => (existsSync(join(shown, path)) ? readdirSync(join(shown, path)).filter((name) => name.endsWith('.md')) : []);
const write = (path, text) => {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), text);
};

rmSync(out, { recursive: true, force: true });
rmSync(join(site, 'public/images'), { recursive: true, force: true });
if (existsSync(join(repo, 'docs/images'))) cpSync(join(repo, 'docs/images'), join(site, 'public/images'), { recursive: true });

// ── Pages ───────────────────────────────────────────────────────────────────
// brightrule_admin_external_rules.md → chapter "admin", page "external-rules"
const pageOf = (file) => {
  const [, chapter, page] = /^brightrule_([a-z0-9]+)_([a-z0-9_]+)\.md$/.exec(file) ?? fail(`src/docs/${file}: expected a name like brightrule_admin_external_rules.md`);
  return { chapter, page: page.replaceAll('_', '-') };
};

/** Links as they work in the repository or in the app → links as they work on the site. */
const relink = (text, from) =>
  text.replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)(?: "[^"]*")?\)/g, (whole, label, href) => {
    // Files on GitHub are those of the version described.
    if (released && href.startsWith(`${github}/`)) return whole.replace(/\/(blob|tree)\/main\//, `/$1/${tag}/`);
    if (/^(https?:|mailto:|#|\/docs(\/|#|$))/.test(href)) return whole;
    // A screen of the running app. The site cannot open it.
    if (href.startsWith('/_console/')) return label;
    const [path, anchor] = href.split('#');
    const hash = anchor ? `#${anchor}` : '';
    const file = decodeURIComponent(new URL(path, `file:///${from}`).pathname.slice(1));
    if (!existsSync(join(shown, file))) fail(`${from}: ${href} leads nowhere`);
    if (!file.startsWith('src/docs/')) return `[${label}](${github}/blob/${released ? tag : 'main'}/${file}${hash})`;
    const { chapter, page } = pageOf(file.slice('src/docs/'.length));
    return `[${label}](/docs/${chapter}/${page}${hash})`;
  });

/** Who tries BrightRule gets the version that the page describes. */
const tagged = (text) => (released ? text.replaceAll(`git clone ${github}.git`, `git clone --branch ${tag} ${github}.git`) : text);

/** Reads a page with front matter, writes it to `to`, and returns its place in the menu. */
const publish = (path, to) => {
  const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(read(path)) ?? fail(`${path} has no front matter`);
  for (const key of ['title', 'description']) if (!new RegExp(`^${key}: \\S`, 'm').test(head)) fail(`${path} has no ${key}`);
  const order = Number(/^order: (\d+)$/m.exec(head)?.[1] ?? fail(`${path} has no order`));
  // The site prints the title from the front matter.
  write(`docs/${to}.md`, `---\n${head}\n---\n${tagged(relink(body, path)).replace(/^\s*# .+\n/, '')}`);
  return { name: to.split('/').at(-1), order };
};
const inOrder = (pages) => pages.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)).map(({ name }) => name);

// ── The manual ──────────────────────────────────────────────────────────────
const chapters = new Map();
for (const file of list('src/docs')) {
  const { chapter, page } = pageOf(file);
  chapters.set(chapter, [...(chapters.get(chapter) ?? []), publish(`src/docs/${file}`, `(manual)/${chapter}/${page}`)]);
}
// The chapters have the names and the order they have in the app.
const bookFile = 'src/books/user-manual.book.ts';
const book = chapters.size === 0 ? '' : existsSync(join(shown, bookFile)) ? read(bookFile) : fail(`src/docs has pages, and ${bookFile}, which names their chapters, is not there`);
const groups = [...book.matchAll(/\{\s*key: '\w+',\s*label: '([^']+)',\s*order: (\d+),\s*include: 'brightrule_(\w+)_\*',?\s*\}/g)]
  .map(([, title, order, name]) => ({ title, order: Number(order), name }))
  .filter(({ name }) => chapters.has(name));
for (const [chapter, pages] of chapters) {
  const { title } = groups.find(({ name }) => name === chapter) ?? fail(`${bookFile} has no group like { key: '${chapter}', label: '…', order: 1, include: 'brightrule_${chapter}_*' }`);
  write(`docs/(manual)/${chapter}/meta.json`, JSON.stringify({ title, pages: inOrder(pages) }));
}

// ── What BrightRule does ────────────────────────────────────────────────────
const readme = read('README.md');
const section = (heading) => {
  const { start, end } = sectionOf(readme, heading) ?? fail(`README.md has no section "${heading}"`);
  return relink(readme.slice(start, end), 'README.md').trim();
};
write('docs/(start)/what.md', `---\ntitle: 明规能做什么\ndescription: 现在能用的功能，以及怎样提问。\n---\n\n${section('功能')}\n\n## 问询方式\n\n${section('问询方式')}\n`);

// ── Pages of the site itself ────────────────────────────────────────────────
const own = (area) => list(`apps/site/content/${area}`).map((file) => publish(`apps/site/content/${area}/${file}`, `(${area})/${area === 'start' ? '' : `${area}/`}${file.replace(/\.md$/, '')}`));

// The areas of the documentation. Each is a tab, and the menu at the left shows the pages of one area only. The name in brackets is not in the address.
const below = (area) => inOrder(own(area)).map((name) => `${area}/${name}`);
const areas = {
  start: ['入门', '明规能做什么，以及怎样试用', inOrder([...own('start'), { name: 'what', order: 1 }])],
  manual: ['用户手册', '给员工和制度管理员', inOrder(groups)],
  run: ['安装和运行', '给管理服务器的人', below('run')],
  make: ['二次开发', '给开发人员', below('make')],
};
const filled = Object.entries(areas).filter(([, [, , pages]]) => pages.length > 0);
for (const [area, [title, description, pages]] of filled) write(`docs/(${area})/meta.json`, JSON.stringify({ title, description, root: true, pages }));
for (const folder of readdirSync(join(shown, 'apps/site/content'))) if (!(folder in areas) || folder === 'manual') fail(`apps/site/content/${folder} is no area of the documentation: use ${Object.keys(areas).filter((area) => area !== 'manual').join(', ')}`);
write('docs/meta.json', JSON.stringify({ title: '文档', pages: filled.map(([area]) => `(${area})`) }));
write('version.json', JSON.stringify({ version, released, shows }));

const source = { released: tag, 'before-first': 'this working tree, because no version has a tag yet', 'working-tree': 'this working tree' }[shows];
console.log(`collect: the documentation of ${source}: ${filled.map(([, [title, , pages]]) => `${title} (${pages.join(', ')})`).join('; ')}`);
