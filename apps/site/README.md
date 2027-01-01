# brightrule.app

The home page and the documentation of BrightRule 明规. Next.js and Fumadocs build it into plain files in `out/`; no server code runs.
It follows the website of [HotERP](https://github.com/objectstack-ai/hoterp/tree/main/apps/site).

```bash
cd apps/site
pnpm install
pnpm dev        # http://localhost:4003, with the texts as they stand here
pnpm build      # builds the texts of this directory and follows every link, then builds what is published
pnpm check      # follows every link inside out/
pnpm test       # the collector and the check before publishing
pnpm typecheck
```

It is a project of its own, with its own lockfile. BrightRule is installed, checked and built without it. `pnpm dev` and `pnpm build` collect the
texts when they start: after a change of a text, start `pnpm dev` again.

## Where to write a text

**Write it where it belongs, not twice.** `scripts/collect.mjs` takes each page from the file that owns it:

| Page | Written in |
|---|---|
| Home page | `app/page.tsx`; the description, the preview banner and the sentence about the editions in `lib/site.ts` |
| 明规能做什么 (`/docs/what`) | the sections 功能 and 问询方式 of the [README](../../README.md) |
| 入门: `/docs`, 用示例集团试用 | `content/start/<page>.md` |
| 用户手册 | `src/docs/brightrule_<chapter>_<page>.md`, served at `/docs/<chapter>/<page>` with `-` for each `_`. The app shows the same text |
| 安装和运行 | `content/run/<page>.md`, served at `/docs/run/<page>` |
| 二次开发 | `content/make/<page>.md`, served at `/docs/make/<page>` |
| Words of the frame: search, menus, buttons | `lib/words.ts` |

A page begins with its `title`, its `description` and its `order` in the menu:

```markdown
---
title: 用示例集团试用
description: 在自己的电脑上启动明规，里面已经有一个虚构集团的 100 份制度。
order: 2
---
```

**An area without a page is not shown.** It appears with its first page; nothing has to be registered. The chapters of the manual take their names and
their order from `src/books/user-manual.book.ts`, from lines like `{ key: 'staff', label: '员工手册', order: 1, include: 'brightrule_staff_*' }`.
The screenshots of the documentation go to `docs/images/` and are served at `/images/`. Links in a page of `content/` begin with `/docs/`; links in
the manual and in the README stay as they work there, and the collector changes them.

The collector stops, and names the file, when a text is not where it reads it. Rename the two sections of the README only together with it.

**What the texts say:**

- Only what works in the app today and was tried. A step in a guide was done exactly as it is written.
- Asking in the app needs the enterprise edition of ObjectOS; the community edition has no chat. Every page that speaks of asking says so.
- Examples and pictures show the invented 示例集团 of this repository, never a real company.
- Simplified Chinese in short, plain sentences, without names of fields and numbers of issues.

The site is Chinese only, at `/` and `/docs`. English will be added under `/en`; the Chinese addresses stay.

## Which version the documentation describes

**Until BrightRule has its first version tag (`v0.1.0`, for example), the documentation is that of `main`.** From then on `pnpm build` takes every page
under `/docs` from the tag of the version in `package.json`, and a change of them on `main` goes live with the next release: nobody reads about what
they cannot install yet. The home page and the code of the site always come from `main`. Nothing has to be switched over; the collector asks the
repository for its tags, and the build needs a connection to it for that.

`pnpm check:released` looks at what `pnpm build` left in `out/` and belongs before every upload. It lets the documentation of a released version pass,
and that of `main` while no version has a tag. It stops when other versions have a tag and the one in `package.json` has none.

A mistake in a page of a released version that should not wait for the next one is corrected on `main` and named in `corrections.json`, under that
version: the full commit that holds the right text, and the files or sections of the README to take from it, for example
`{ "0.1.0": { "<commit>": ["apps/site/content/start/try.md", "README.md#功能"] } }`.

## The icon

`app/icon.svg` is a **proposal** until Jack has agreed to it: a page with one bright line, which is also 日, the left half of 明. `components/logo.tsx` draws the
same without the tile. Change both together. Its colours are those of the site, in `app/global.css`.
