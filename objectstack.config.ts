import { defineStack } from '@objectstack/spec';
import { ConnectorRestPlugin } from '@objectstack/connector-rest';
import { ConnectorOpenApiPlugin } from '@objectstack/connector-openapi';
import { ConnectorMcpPlugin } from '@objectstack/connector-mcp';
import * as objects from './src/objects';
import * as views from './src/views';
import * as actions from './src/actions';
import * as flows from './src/flows';
import * as dashboards from './src/dashboards';
import * as apps from './src/apps';
import * as skills from './src/skills';
import * as picklists from './src/picklists';
import * as permissions from './src/security';
import * as capabilities from './src/security/capabilities';
import * as datasets from './src/datasets';
import * as aiContexts from './src/ai-contexts';
import * as pages from './src/pages';
import * as books from './src/books';
import * as knowledgeSources from './src/knowledge';
import { BrightRuleSeedData } from './src/data/seed';
import { policyHooks } from './src/qa';

// Every value a barrel exports, as the list a stack key takes: typed by what
// the barrel exports, and an empty list while it exports nothing yet.
const exportsOf = <M extends object>(barrel: M): M[keyof M][] => Object.values(barrel);

// This file is a MODULE, and the whole module is the stack: the default
// export below is the base, and every NAMED export is merged onto it as a
// top-level stack key under its own name. A helper exported from here is
// therefore read as a stack key and the build refuses it — keep helpers in a
// sibling module and import them. Only names the stack schema declares
// (onEnable, functions, the collections) belong here as named exports.
export default defineStack({
  manifest: {
    id: 'ai.objectstack.brightrule',
    namespace: 'brightrule',
    version: '0.1.0',
    type: 'app',
    name: 'BrightRule',
    // Protocol compatibility range: the metadata-protocol major this app is
    // authored against. The runtime checks it before it loads anything, so a
    // runtime outside the range refuses this app at the boundary with the exact
    // migration command instead of crashing later. Scaffolding stamped it to
    // match the ObjectStack version you installed — change it when you
    // deliberately move to a new protocol major, not to silence a mismatch.
    // Guide: https://objectstack.ai/docs/upgrading
    engines: { protocol: '^19' },
  },

  // `automation` backs flow execution and materializes any declarative
  // `connectors:` entry into a live, dispatchable connector at boot. The
  // connector executors below register their provider factories with it —
  // without `automation` loaded they have nowhere to register and boot fails,
  // so keep this capability whenever `plugins:` lists a connector.
  //
  // `triggers` fires a flow that starts on a record change, the kind
  // `objectstack generate flow NAME` writes: without it this config stops
  // loading once it holds such a flow. It can go if this project will never
  // hold one.
  requires: [
    'automation',
    'triggers',
    // 'record-context' serves get_record_context, which reads the context pack
    // behind the record page's 「问 AI」 (src/ai-contexts, ADR-0160).
    'record-context',
  ],

  // Generic connector executors, default-present so you can add a `connectors:`
  // entry naming `provider: 'rest' | 'openapi' | 'mcp'` and have it materialize
  // with zero host code. Zero-arg = contribute the provider factory only. Brand
  // connectors (Slack, …) stay marketplace/opt-in.
  // Security: a declarative `mcp` stdio transport spawns a local process from
  // metadata, so it is denied by default — opt in per host with
  // `new ConnectorMcpPlugin({ declarativeStdio: ['<trusted-command>'] })`.
  // Authoring guide: https://objectstack.ai/docs/automation/connectors
  plugins: [
    new ConnectorRestPlugin(),
    new ConnectorOpenApiPlugin(),
    new ConnectorMcpPlugin(),
  ],

  // The policy object's lifecycle hooks (src/qa) and the sample policies
  // (src/data). Every hook is metadata-only: the app ships no code plugin
  // (brightrule#19).
  hooks: policyHooks,
  data: BrightRuleSeedData,

  // Every directory `objectstack generate` writes into is wired here: its
  // index.ts exports what the directory holds, and each list below hands
  // those exports to the stack. `objectstack generate view NAME` adds a file
  // and one export line, and the view is part of this stack with no edit to
  // this file. A directory that is not wired here is never loaded, and
  // `objectstack validate` neither counts nor checks what it holds.
  objects: exportsOf(objects),
  views: exportsOf(views),
  actions: exportsOf(actions),
  flows: exportsOf(flows),
  dashboards: exportsOf(dashboards),
  apps: exportsOf(apps),
  skills: exportsOf(skills),
  picklists: exportsOf(picklists),
  permissions: exportsOf(permissions),
  // The authorization capabilities this app defines (ADR-0066 D1); the
  // permission sets above grant them, actions require them.
  capabilities: [
    capabilities.PolicyDiagnoseCapability,
    capabilities.PolicyMaintainCapability,
    capabilities.SuggestionHandleCapability,
  ],
  datasets: exportsOf(datasets),
  aiContexts: exportsOf(aiContexts),
  pages: exportsOf(pages),
  // The user manual's contents. Its pages are the Markdown files of src/docs,
  // which the build collects by itself: a page needs no export.
  books: exportsOf(books),
  // The policy-clause knowledge source (brightrule#77): indexed when the
  // environment configures an embedder; search_knowledge serves it.
  knowledgeSources: exportsOf(knowledgeSources),
});
