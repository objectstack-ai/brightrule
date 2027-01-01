# BrightRule 明规

**集团制度管理与智能问询** — Policy Management & AI Policy Assistant, built on
[ObjectStack](https://objectstack.ai).

## 功能

- **制度库**：按大类、分类、层级和生效日期浏览已发布的制度，每份制度带正文、附件、文号、所属单位、发文方式（印发、转发、参照执行）和关联制度。
- **按单位隔离可见**：集团制度全员可见，公司制度只对本公司及下级单位可见，平级单位互相看不到。
- **AI 问询**（要用 ObjectOS 企业版）：员工在「问制度」页直接提问，AI 只依据提问人有权查看的已发布制度作答。答复分「结论、依据、出处」三段，引用条款原文，出处可以点开，并在制度正文中定位到原文。看某一份制度时，可以点制度页页头的「问 AI」，只针对这一份提问。
- **外部法规**：国家、省、市的规定可以作为外部法规录入，问询时一并参考。
- **制度维护**（制度管理员）：维护制度台账和外部法规，处理制度意见。

## 问询方式

在应用里提问要用 ObjectOS 企业版：员工登录后在「问制度」页提问，平台按提问人身份和所属单位作答。社区版没有自带的聊天，可以查阅和维护制度。

问询先在「制度条款知识库」里检索相关条款，再读整份制度作答。知识库需要环境配置嵌入模型（「系统设置」的「AI 与向量化」里的「向量化」）；没有配置时，问询会改为按制度目录查找，效果会差一些。

## 外部 AI 客户端（MCP）

应用同时是一个 MCP 服务器（`/api/v1/mcp`），外部 AI 客户端连上后，按调用人的权限读取制度。「制度问询」技能目前不会经 MCP 下发，客户端拿不到明规的问询规则，答复不保证有依据和出处（见 [#123](https://github.com/objectstack-ai/brightrule/issues/123)）。

## 部署

- **ObjectOS 企业版**：见 [`deploy/objectos-ee`](deploy/objectos-ee/README.md)。
- **社区版运行时（Docker）**：见下文「Deploy」一节。

导入制度后，运行一次单位共享脚本，为每个所属单位建好可见性规则：

```bash
OS_URL=https://… OS_EMAIL=… OS_PASSWORD=… node scripts/sharing/policy-unit-sharing.mjs --dry-run   # 先预览
OS_URL=https://… OS_EMAIL=… OS_PASSWORD=… node scripts/sharing/policy-unit-sharing.mjs             # 再执行
```

脚本可以重复运行；以后如果把制度挂到一个原来没有制度的单位下，再运行一次即可。

## 参与

- **提 issue**：报告故障、提出需求，任何人都可以在 [issues](https://github.com/objectstack-ai/brightrule/issues) 里提。
- **提 PR**：ObjectStack AI LLC 以外的人，先在自己的 PR 或 issue 里留言同意[贡献者协议](CLA.md)，再合并。只签一次，目前只接受个人签署。你保留自己的版权，ObjectStack AI LLC 也可以按商业许可提供你的改动。

## 许可证

BrightRule 明规按 [AGPL-3.0](LICENSE)（仅第 3 版，`AGPL-3.0-only`）授权，不附加例外条款。Copyright (C) 2026 ObjectStack AI LLC。以许可证原文为准。

不想接受这些条款的，可以购买商业许可：[sales@objectstack.ai](mailto:sales@objectstack.ai)。在法律允许的范围内，明规不附带任何担保（AGPL 第 15、16 条）。

`.claude/skills/` 里的技能和示例文件 `src/objects/note.object.ts` 来自 [ObjectStack](https://github.com/objectstack-ai/objectstack)，按 Apache-2.0 授权。

---

## Development

## Getting started

```bash
pnpm install
pnpm dev
```

After editing any metadata (an object, view, flow, …), run `pnpm validate` —
see [Verify your changes](#verify-your-changes) below. It catches mistakes
that otherwise fail silently at runtime.

The REST API is served at `http://localhost:3000/api/v1`. Data endpoints
require a session — the dev server seeds a login-ready admin
(`admin@objectos.ai` / `admin123`) on an empty database:

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/v1/auth/sign-in/email \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@objectos.ai","password":"admin123"}'

curl -b cookies.txt "http://localhost:3000/api/v1/data/<your_object>"
```

## The Console

`pnpm dev` also serves the admin Console at `http://localhost:3000/_console/`.
The app **明规** opens on 问制度; 制度库 lists the published policies, and
制度维护 (制度台账, 外部法规, 制度意见) is shown to users holding the 制度管理员
permission set.

## Your app is an MCP server

Every ObjectStack app is itself a
[Model Context Protocol](https://modelcontextprotocol.io) server — **on by
default**, no plugin to install. `pnpm dev` prints the endpoint and a
ready-to-paste connect command on boot; point a coding agent (Claude Code,
Cursor, any MCP client) at it and it can read your schema, query data, and run
your exposed actions — all under the caller's own permissions and RLS:

```bash
claude mcp add --transport http my-app http://localhost:3000/api/v1/mcp
```

Set `OS_MCP_SERVER_ENABLED=false` to turn it off. This is the *serve* side — the
reverse of the `mcp` connector below (which lets your app *call* other MCP
servers). See [Connect an MCP Client](https://objectstack.ai/docs/ai/connect-mcp)
for OAuth, API keys, and which objects/actions become tools.

## Layout

- `objectstack.config.ts` — environment manifest and the wiring for every directory below
- `src/objects/` — 制度 (`brightrule_policy`), 制度附件, 制度条款 (derived, one row per clause), 制度意见
- `src/apps/`, `src/views/`, `src/pages/` — the 明规 app, its list views and the policy reading page
- `src/skills/` — the 制度问询 skill used by the AI chat
- `src/knowledge/` — the 制度条款知识库 the skill searches
- `src/qa/` — hooks: clause sync, trial / parent / category bookkeeping, suggestion intake
- `src/security/` — permission sets: 问询人 (employees) and 制度管理员
- `src/actions/` — AI diagnosis of a policy, handling a suggestion
- `src/data/` — dev seed (synthetic sample policies)
- `scripts/sharing/` — per-unit sharing rule reconciler (see 部署 above)
- `fixtures/originals/` — synthetic sample originals for upload / preview
- `apps/site/` — the website brightrule.app, a project of its own; its docs take 功能 and 问询方式 from this file ([README](apps/site/README.md))

## Connectors (default providers)

`objectstack.config.ts` wires the three **generic connector executors**, so you
can call an external system from a flow as pure metadata — no host code:

| Provider | Package | Use for |
|:---|:---|:---|
| `rest` | `@objectstack/connector-rest` | Any JSON/HTTP REST API |
| `openapi` | `@objectstack/connector-openapi` | An API described by an OpenAPI document |
| `mcp` | `@objectstack/connector-mcp` | A Model Context Protocol server |

Add a `connectors:` entry that names one of these `provider`s and the
`automation` capability materializes it into a live, dispatchable connector at
boot — see [Automation → Connectors](https://objectstack.ai/docs/automation/connectors)
for how that materialization works; a flow's `connector_action` node then
calls it. To add a brand connector (e.g. Slack), install its package and add
`new ConnectorSlackPlugin()` to `plugins:`; to drop a provider, remove its
plugin.

> **Security — declarative MCP over stdio.** An `mcp` connector whose transport
> spawns a local process (`stdio`) is denied by default, because the command
> comes from metadata. Opt in per host with
> `new ConnectorMcpPlugin({ declarativeStdio: ['node'] })`; `http` transports
> need no opt-in.

See [Automation → Flows](https://objectstack.ai/docs/automation/flows) for
the full connector and `connector_action` guide.

## Verify your changes

After editing any metadata, run:

```bash
pnpm validate     # schema + CEL predicates + widget bindings (no artifact)
pnpm lint         # authoring rules validate does not run — e.g. a handler that
                  # stopped lowering to a metadata-only body
pnpm typecheck    # TypeScript types against @objectstack/spec
pnpm test         # your app's own tests, against the real engine
```

`pnpm validate` runs the same gates as `pnpm build` and catches mistakes that
otherwise fail *silently at runtime* — e.g. a bare `done` (instead of
`record.done`) in an action predicate that would hide the action on every
record.

`pnpm test` checks what the app *does*: the tests under `src/**/__tests__/`
boot this app's stack in-process with `bootStack` from `@objectstack/verify`
(in-memory database, no server) and assert business behaviour — visibility by
unit, clause sync, permissions — through real writes and reads as a given user.

## Deploy

The project ships container-ready — the `Dockerfile` builds your metadata into
an artifact and runs it on the official ObjectStack runtime image
(`ghcr.io/objectstack-ai/objectstack`):

```bash
# Image only
docker build -t my-app .

# Or the full app + Postgres stack
cat > .env <<EOF
POSTGRES_PASSWORD=$(openssl rand -hex 16)
OS_AUTH_SECRET=$(openssl rand -hex 32)
OS_SECRET_KEY=$(openssl rand -hex 32)
EOF
docker compose up -d
curl -fsS http://localhost:8080/api/v1/health
```

Bare Node, Kubernetes, reverse-proxy wiring, and the required secrets are
covered in [Self-Hosted Deployment](https://objectstack.ai/docs/deployment/self-hosting).

### A Studio change is not in the image

The image carries what `src/` builds into, and nothing else. A change you save
in Studio, in the Console `pnpm dev` serves, is stored in that environment's
database (locally, `.objectstack/data/`) as an item of the package
`<this app's package id>.custom`. It is never written to `src/`, so
`pnpm build`, the `Dockerfile` and `docker compose` leave it behind.

- To make it part of the app, make the same change in `src/`: that is what is
  validated, reviewed and deployed. Ask your coding agent to do it in code, not
  in Studio.
- To keep it as a customization, take it out as a package while `pnpm dev`
  runs: `npx os login --url http://localhost:3000` once, then
  `npx os package export --url http://localhost:3000`, writes every package the database holds that
  `src/` does not register, the `.custom` package among them, to
  `objectstack-export/NN-ID/objectstack.json`. Commit that directory, and once
  the deployment is up install each file into it in the numbered order with
  `npx os package install objectstack-export/NN-ID/objectstack.json --url URL`.

`pnpm build` prints a notice when your local dev database holds such a change.
