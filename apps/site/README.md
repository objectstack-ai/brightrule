# brightrule.app

明规的首页和文档。用 Next.js 和 Fumadocs 构建成静态文件，写在 `out/` 里，不跑服务器代码。

```bash
cd apps/site
pnpm install
pnpm dev                    # http://localhost:4003，边改边看
pnpm build && pnpm check    # 构建，并检查每一个站内链接
pnpm test                   # 收集脚本和发布前检查的测试
pnpm preview                # http://localhost:4104，按 Cloudflare 的方式显示构建好的文件
```

每个 PR 的 CI 都跑测试、构建和链接检查（`.github/workflows/ci.yml` 里的 `Website`）。网站取自手册和 README，所以不管改了哪些文件都跑。

这是一个独立的项目，有自己的 lockfile。安装、检查和构建明规应用时都不需要它。

## 文字写在哪里

文字写在它本来的地方，不在这里写第二遍。`scripts/collect.mjs` 负责收集：

| 网站上 | 文字在哪里改 |
|---|---|
| `/docs/what` 明规能做什么 | 仓库根 `README.md` 的「功能」和「问询方式」 |
| `/docs/try` 用示例集团试用 | 仓库根 `README.md` 的「用示例集团试用」 |
| 预览版提示 | 仓库根 `README.md` 顶部的引用。首页和文档显示原文；每页顶部的提示条是一句短的，写在 `components/document.tsx`。引用去掉后，提示条也随之消失 |
| `/docs/<章>/<页>` 用户手册 | `src/docs/brightrule_<章>_<页>.md`，应用里和网站上读到的是同一份。员工手册的章是 `staff`，制度管理员手册的章是 `admin` |
| 首页 | `components/home.tsx`；截图在 `public/home/`，取自用示例集团运行的明规，不修改 |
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

## 发布

网站由 Cloudflare 提供，地址只有 brightrule.app，设置在 `wrangler.jsonc` 和 `public/_headers`。合并不会自动发布。有人手动启动 GitHub 上的 *Publish the website*（`.github/workflows/publish-website.yml`）时，它取 `main`，构建，检查每一个链接，通过后才上传。选了别的分支会报错停下。

### 发布前看什么

1. **`main` 最新的提交是绿的**。第一条命令列出最新提交，第二条列出 CI 最近一次在 `main` 上的结果，两个编号要相同，结果要是 `success`：

   ```bash
   runs=repos/objectstack-ai/brightrule/actions/workflows
   git fetch origin main && git rev-parse origin/main
   gh api "$runs/ci.yml/runs?branch=main&event=push&per_page=1" --jq '.workflow_runs[0] | .head_sha, .conclusion'
   ```

2. **这次会上线什么**。列出上次发布之后改过网站文字或程序的提交，每一个都应当审核过。第一次发布时没有上一次，跳过这条，把整个网站看一遍：

   ```bash
   live=$(gh api "$runs/publish-website.yml/runs?status=success&per_page=1" --jq '.workflow_runs[0].head_sha')
   git log --oneline "$live..origin/main" -- :/apps/site :/README.md :/src/docs :/src/books :/package.json
   ```

   有了版本标签之后，`/docs` 下的页面随发版上线，见「显示哪个版本的文档」。刚发版时，先确认新版本的标签已经在 GitHub 上。

3. **页面看上去是对的**：在 `main` 上运行 `pnpm build && pnpm preview`，看首页和改过的页面，桌面和手机宽度都看。

### 启动

在 GitHub 的 Actions 里选 *Publish the website*，点 *Run workflow*，分支选 `main`；或者 `gh workflow run publish-website.yml --ref main`。它取启动那一刻的 `main`，所以先核对这次运行的提交编号和刚才看过的一样，不一样就取消，重新看。

### 发布后看什么

1. 这次运行是绿的。
2. 打开 https://brightrule.app 的首页、`/docs` 和每一个改过的页面，并搜一个中文词。新页面要过一会儿才到达所有服务器，第一次发布还要等 Cloudflare 建好 DNS 记录和证书；先等几分钟再看一次，再当成出错。
3. 不对的话，在 `main` 上改回来，再发布一次。

### 密钥放在哪里

两个密钥放在 GitHub 仓库的 `website` 环境里（Settings → Environments → `website`），由仓库管理员建立：

| 名称 | 内容 |
|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 账户的编号 |
| `CLOUDFLARE_API_TOKEN` | 用模板 *Edit Cloudflare Workers* 建的令牌，只限这一个账户和 brightrule.app |

- **先限制分支，再放密钥**：环境的 *Deployment branches* 只允许 `main`。在建好之前不要启动发布：GitHub 会自动建一个没有任何限制的同名环境。
- ⛔ 不放在仓库密钥里：任何分支的 workflow 都能读到那里。
- 只有上传那一步拿得到密钥。缺少任何一个，那一步会写明缺哪个并报错，不上传。

## 地址

中文页面就在 `/` 和 `/docs`。以后加英文，用 `/en`，不改中文的地址。

## 图标

`app/icon.svg`：一份制度，荧光笔划出了要找的那一条。页面左上角的 `components/logo.tsx` 是同一个图形，没有底色。主色在 `app/global.css`。

分享链接时显示的图片是 `public/og.png`，说明是 `lib/site.ts` 里的 `description`。
