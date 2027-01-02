// 网站上的文字从各自的出处收集，不写第二遍：
//
//   node scripts/collect.mjs          已发布版本的文档（取自它的标签，加上 corrections.json 里的更正）；没有标签时同 --next
//   node scripts/collect.mjs --next   当前工作目录里的文档
//
//   README.md         「功能」「问询方式」        → /docs/what
//                     「用示例集团试用」          → /docs/try
//                     顶部引用里的预览版提示      → 首页、每页顶部的提示条、/docs
//   src/docs/*.md     应用里的用户手册            → /docs/<章>/<页>，文件名 brightrule_<章>_<页>.md
//   src/books/        手册各章的名称和顺序
//   content/          只有网站才有的页面：index.md；run/ 给管理服务器的人，make/ 给二次开发的人
//
// 还没有内容的区不显示。文件不再是这里认得的样子时，报错停下：悄悄少一页更糟。
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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
const { version, tag, released, from: shown } = documented(repo, {
  next: process.argv.includes('--next'),
  corrections: JSON.parse(readFileSync(join(site, 'corrections.json'), 'utf8')),
  fail,
});
const github = 'https://github.com/objectstack-ai/brightrule/';
const ref = released ? tag : 'main';

/** 文档所属版本里的文件。 */
const read = (path) => readFileSync(join(shown, path), 'utf8');
const list = (path) => (existsSync(join(shown, path)) ? readdirSync(join(shown, path)).filter((name) => name.endsWith('.md')) : []);
const texts = 'apps/site/content';
const write = (path, text) => {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), text);
};
const meta = (path, content) => write(`docs/${path}/meta.json`, JSON.stringify(content));
/** GitHub 上的文件链接到文档所属的版本。 */
const publish = (path, text) => write(`docs/${path}`, text.replace(/(https:\/\/github\.com\/objectstack-ai\/brightrule\/(?:blob|tree)\/)main\//g, `$1${ref}/`));

rmSync(out, { recursive: true, force: true });

// ── 链接 ────────────────────────────────────────────────────────────────────
// brightrule_staff_ask.md → 章 staff，页 ask
const pageOf = (file) => {
  const [, chapter, page] = /^brightrule_([a-z0-9]+)_([a-z0-9_]+)\.md$/.exec(file) ?? fail(`src/docs/${file}：文件名应当像 brightrule_staff_ask.md`);
  return { chapter, page: page.replaceAll('_', '-') };
};
/** 仓库里或应用里能用的链接 → 网站上能用的链接。 */
const relink = (text, from) =>
  text.replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)(?: "[^"]*")?\)/g, (whole, label, href) => {
    if (/^(https?:|mailto:|#)/.test(href)) return whole;
    // 运行着的应用里的页面，网站打不开。
    if (href.startsWith('/_console/')) return label;
    const [path, anchor] = href.split('#');
    const hash = anchor ? `#${anchor}` : '';
    const file = decodeURIComponent(new URL(path, `file:///${from}`).pathname).slice(1);
    if (!existsSync(join(shown, file))) fail(`${from}：${href} 指向的文件不存在`);
    if (!file.startsWith('src/docs/')) return `[${label}](${github}blob/main/${file}${hash})`;
    const { chapter, page } = pageOf(file.slice('src/docs/'.length));
    return `[${label}](/docs/${chapter}/${page}${hash})`;
  });

// ── 用户手册 ────────────────────────────────────────────────────────────────
const chapters = new Map();
for (const file of list('src/docs')) {
  const { chapter, page } = pageOf(file);
  const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(read(`src/docs/${file}`)) ?? fail(`src/docs/${file} 开头没有标题和说明`);
  const order = Number(/^order: (\d+)$/m.exec(head)?.[1] ?? fail(`src/docs/${file} 没有 order`));
  chapters.set(chapter, [...(chapters.get(chapter) ?? []), { page, order }]);
  // 网站用开头的 title 显示标题，正文里的那一行去掉。
  publish(`(manual)/${chapter}/${page}.md`, `---\n${head}\n---\n${relink(body, `src/docs/${file}`).replace(/^\s*# .+\n/, '')}`);
}
// 各章的名称和顺序与应用里相同。
const groups = chapters.size
  ? [...read('src/books/user-manual.book.ts').matchAll(/\{ key: '\w+', label: '([^']+)', order: (\d+), include: 'brightrule_(\w+)_\*' \}/g)]
      .map(([, title, order, chapter]) => ({ title, order: Number(order), chapter }))
      .sort((a, b) => a.order - b.order)
  : [];
for (const { chapter } of groups) if (!chapters.has(chapter)) fail(`src/books/user-manual.book.ts：没有名为 brightrule_${chapter}_* 的页面`);
for (const [chapter, pages] of chapters) {
  const { title } = groups.find((group) => group.chapter === chapter) ?? fail(`src/books/user-manual.book.ts 里没有 brightrule_${chapter}_* 这一章`);
  pages.sort((a, b) => a.order - b.order || a.page.localeCompare(b.page));
  meta(`(manual)/${chapter}`, { title, pages: pages.map(({ page }) => page) });
}

// ── README ──────────────────────────────────────────────────────────────────
const readme = read('README.md');
const section = (heading) => {
  const { start, end } = sectionOf(readme, heading) ?? fail(`README.md 没有「${heading}」一节`);
  return relink(readme.slice(start, end), 'README.md').trim();
};
// README 顶部写着明规是预览版。只要还写着，网站就在每一页上照样说明。
const notice = readFileSync(join(repo, 'README.md'), 'utf8').split('\n## ')[0].split('\n').filter((line) => line.startsWith('> ')).map((line) => line.slice(2)).join('');
const quoted = notice && `> ${notice}\n\n`;
const page = (path, title, description, body) => publish(path, `---\ntitle: ${title}\ndescription: ${description}\n---\n\n${body}\n`);

page('(start)/what.md', '明规能做什么', '现在能用的功能、提问的方式，以及还没有做的。', `${quoted}## 功能\n\n${section('功能')}\n\n## 问询方式\n\n${section('问询方式')}`);
let trial = section('用示例集团试用');
if (released) {
  // 试用的人拿到的，应当就是文档所写的版本。
  const clone = `git clone ${github.slice(0, -1)}.git\n`;
  if (!trial.includes(clone)) fail(`README.md「用示例集团试用」里没有「${clone.trim()}」这一行`);
  trial = trial.replace(clone, clone.replace('clone ', `clone --branch ${tag} `));
}
page('(start)/try.md', '用示例集团试用', '在自己的电脑上启动明规，里面有 100 份虚构的制度。', trial);

// ── 只有网站才有的页面 ──────────────────────────────────────────────────────
publish('(start)/index.md', read(`${texts}/index.md`).replace(/^---\n[\s\S]*?\n---\n\n/, (head) => head + quoted));
/** content/<folder>/ 里的页面，按给出的顺序。目录里有而没有排进来的，报错。 */
const menu = (folder, names) => {
  const files = list(`${texts}/${folder}`);
  for (const file of files) {
    if (!names.includes(file.replace(/\.md$/, ''))) fail(`content/${folder}/${file} 没有排进目录`);
    publish(`(${folder})/${folder}/${file}`, read(`${texts}/${folder}/${file}`));
  }
  return names.filter((name) => files.includes(`${name}.md`)).map((name) => `${folder}/${name}`);
};

// ── 四个区 ──────────────────────────────────────────────────────────────────
// 每个区是页面顶部的一个标签，左侧目录只显示这个区的页面。括号里的名字不出现在地址里。
const areas = {
  start: ['入门', '它能做什么，怎样试用', ['index', 'what', 'try']],
  manual: ['用户手册', '给员工和制度管理员', groups.map(({ chapter }) => chapter)],
  run: ['安装和运行', '给管理服务器的人', menu('run', ['accounts'])],
  make: ['二次开发', '修改明规、API 和源代码', menu('make', [])],
};
const filled = Object.entries(areas).filter(([, [, , pages]]) => pages.length > 0);
for (const [area, [title, description, pages]] of filled) meta(`(${area})`, { title, description, root: true, pages });
meta('.', { title: '文档', pages: filled.map(([area]) => `(${area})`) });

write('version.json', JSON.stringify({ version, released }));
write('home.json', JSON.stringify({ notice: notice.replaceAll('**', '') }));
console.log(`collect: ${released ? tag : '当前工作目录'} 的文档，${filled.map(([, [title, , pages]]) => `${title} ${pages.length} 项`).join('，')}`);
