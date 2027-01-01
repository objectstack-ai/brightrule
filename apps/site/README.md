# brightrule.app

明规的首页和文档。用 Next.js 和 Fumadocs 构建成静态文件，写在 `out/` 里，不跑服务器代码。

```bash
cd apps/site
pnpm install
pnpm dev                    # http://localhost:4003，边改边看
pnpm build && pnpm check    # 构建，并检查每一个站内链接
pnpm preview                # http://localhost:4104，按 Cloudflare 的方式显示构建好的文件
```

这是一个独立的项目，有自己的 lockfile。安装、检查和构建明规应用时都不需要它。

## 文字写在哪里

文字写在它本来的地方，不在这里写第二遍。`scripts/collect.mjs` 负责收集：

| 网站上 | 文字在哪里改 |
|---|---|
| `/docs/what` 明规能做什么 | 仓库根 `README.md` 的「功能」和「问询方式」 |
| `/docs/try` 用示例集团试用 | 仓库根 `README.md` 的「用示例集团试用」 |
| 预览版提示 | 仓库根 `README.md` 顶部的引用。首页和文档显示原文；每页顶部的提示条是一句短的，写在 `components/document.tsx`。引用去掉后，提示条也随之消失 |
| `/docs/<章>/<页>` 用户手册 | `src/docs/brightrule_<章>_<页>.md`，应用里和网站上读到的是同一份。员工手册的章是 `staff`，制度管理员手册的章是 `admin` |
| 首页 | `components/home.tsx` |
| `/docs` | `content/index.md` |
| 安装和运行 | `content/run/<页>.md` |
| 二次开发 | `content/make/<页>.md` |

**手册的页面**，开头要有 `title`、`description` 和 `order`（在本章里的顺序）。页名里的 `_` 在地址里写成 `-`。各章的名称和顺序取自 `src/books/user-manual.book.ts`，每章写成一行：

```ts
{ key: 'staff', label: '员工手册', order: 0, include: 'brightrule_staff_*' },
```

**`content/run/` 和 `content/make/` 的页面**，开头要有 `title` 和 `description`，并且把页名按顺序写进 `scripts/collect.mjs` 里 `areas` 的 `menu('run', […])` 或 `menu('make', […])`。

文档分四个区：入门、用户手册、安装和运行、二次开发。没有页面的区不显示。

认不出的文件名、缺少的小节、没有排进目录的页面、指向不存在的文件的链接，都会让构建报错停下。

## 显示哪个版本的文档

- **第一次发版之前**，网站显示 `main` 上的文档。
- **有了版本标签之后**，`pnpm build` 从 `package.json` 里那个版本的标签（例如 `v0.1.0`）取 `/docs` 下的全部页面，`main` 上的改动随下一次发版上线。首页、预览版提示和网站程序仍取自 `main`。`pnpm dev` 和 `pnpm build` 的前半段始终显示当前目录里的文字，写错的地方在自己的 PR 里就能发现。
- `pnpm release` 上传之前先检查这一点：有了标签，却还在显示没发布的文档，就不上传。

已发布的文档有错，又等不到下次发版时，先在 `main` 改好，再写进 `corrections.json`：版本号下面写提交的完整编号，和要从那个提交取的文件、目录或 README 小节，例如 `{ "0.1.0": { "<提交编号>": ["README.md#功能"] } }`。后写的覆盖先写的。

## 地址

中文页面就在 `/` 和 `/docs`。以后加英文，用 `/en`，不改中文的地址。

## 图标

`app/icon.svg`：一份制度，荧光笔划出了要找的那一条。页面左上角的 `components/logo.tsx` 是同一个图形，没有底色。主色在 `app/global.css`。
