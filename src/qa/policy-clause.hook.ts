import { defineHook, type HookContext } from '@objectstack/spec/data';
import { defineJob } from '@objectstack/spec/system';

/**
 * 制度条款同步 — keeps `brightrule_policy_clause` (the retrieval units the
 * knowledge source indexes) in step with a policy's body and attachments.
 *
 * A policy's clauses are recut whenever its body, title, unit or status
 * changes, and whenever one of its attachments is added, changed or removed.
 * Only a published policy has clauses; any other status clears them.
 *
 * The cut (general rules, no rule names a particular policy):
 * - a body with 「第X条」 articles: one article per clause; an article longer
 *   than MAX characters is cut by paragraph, each piece keeping its article;
 * - a body without articles: by heading, and inside a heading by leading
 *   numbers (4.6.7, 一、, （一）, 1、, 1）, ①) gathered to about TARGET characters;
 * - a heading line longer than 40 characters or with a full stop is text;
 * - a table stays with its article/section; a table over MAX characters is cut
 *   into row groups, each repeating the header and the sentence before it; a
 *   「注」 line right after a table stays with it;
 * - an attachment whose table puts 「附件N」/「附表N」 in its first cell starts a
 *   new attachment there (the source wrote several attachments in one file);
 * - every clause begins with 【单位｜制度名｜附件N《名称》】章 > 节 > 条.
 *
 * Writes are a diff by sequence: a clause whose text and placement are
 * unchanged is not written, a changed one is updated in place, a missing one
 * inserted, and a leftover or duplicate one deleted one row at a time (a
 * predicate delete emits no per-row event, so the knowledge index would keep
 * it). Every written clause is re-embedded by the knowledge service as it
 * lands, about a second a row on a hosted environment — so an edit touches
 * only the clauses it changed, and a cut cut short resumes where it stopped.
 *
 * A sandboxed body runs at most 30 s, which a policy of a few hundred clauses
 * does not fit. So the hook writes for HOOK_BUDGET_MS and records whether it
 * finished on the policy (`clause_sync_state`); PolicyClauseSyncJob finishes
 * the rest, one policy at a time.
 *
 * The cut is one string (CLAUSE_CORE) shared by the hooks and the job; the
 * test runs it against a fake `ctx` (src/qa/__tests__/policy-clause.test.ts).
 */
const CLAUSE_CORE = `
const MAX = 800, TARGET = 500;
const pick = (o, k) => (o && o[k] && typeof o[k] === 'object' ? o[k].id : o && o[k]);
const KEYS = ['title', 'owning_unit', 'origin', 'attachment_label', 'path', 'kind', 'section_key', 'clause_hash', 'content'];
const syncClauses = async (api, policyId, deadline) => {
const clauses = api.object('brightrule_policy_clause');
const existing = await clauses.find({ where: { policy: policyId }, fields: ['id', 'seq'].concat(KEYS), orderBy: [{ field: 'seq', order: 'asc' }], limit: 5000 });
const policy = await api.object('brightrule_policy').findOne({ where: { id: policyId } });
let rows = [];
if (policy && policy.status === 'published') {
  const unitId = pick(policy, 'owning_unit');
  let unitName = '';
  if (unitId) {
    const u = await api.object('sys_business_unit').findOne({ where: { id: unitId } });
    unitName = (u && u.name) || '';
  }
  const ART = /^\\s*\\*{0,2}\\s*(第[一二三四五六七八九十百零〇两\\d]+条)\\s*\\*{0,2}/;
  const NUM = /^\\s*(\\d+(?:\\.\\d+){1,4}|[一二三四五六七八九十]+、|（[一二三四五六七八九十]+）|\\d+[、.．]|\\d+）|[①②③④⑤⑥⑦⑧⑨⑩])\\s*\\S/;
  const HEAD = /^(#{1,6})\\s+(.*)$/;
  const EMBED = /^\\s*\\|\\s*(?:\\|\\s*)*#?\\s*(附[件表]\\s*\\d+)\\s*(?:<br>|[:：\\s])\\s*([^|<]{0,60})/;
  const SEP = /^\\s*\\|[\\s\\-:|]+\\|\\s*$/;
  const NOTE = /^\\s*[（(]?注/;
  const realHead = (t) => { t = t.trim(); return t.length > 0 && t.length <= 40 && t.indexOf('。') < 0; };
  const chunks = (lines) => {
    const out = []; let cur = []; let i = 0;
    const flush = () => { const t = cur.join('\\n').trim(); if (t) out.push(t); cur = []; };
    while (i < lines.length) {
      const ln = lines[i];
      if (ln.trimStart().startsWith('|')) {
        const tbl = [];
        while (i < lines.length && lines[i].trimStart().startsWith('|')) { tbl.push(lines[i]); i++; }
        while (i < lines.length && (!lines[i].trim() || NOTE.test(lines[i]))) {
          if (lines[i].trim()) tbl.push(lines[i]);
          i++;
          if (i < lines.length && lines[i].trim() && !NOTE.test(lines[i])) break;
        }
        const ttxt = tbl.join('\\n');
        if (cur.join('\\n').length + ttxt.length <= MAX) { cur.push(...tbl); continue; }
        let intro = '';
        for (let k = cur.length - 1; k >= 0; k--) { if (cur[k].trim() && !cur[k].trimStart().startsWith('|')) { intro = cur[k]; break; } }
        flush();
        const head = tbl.length > 1 && SEP.test(tbl[1]) ? tbl.slice(0, 2) : tbl.slice(0, 1);
        const body = tbl.slice(head.length);
        let grp = [];
        for (const row of body) {
          if (head.concat(grp, [row]).join('\\n').length + intro.length > MAX && grp.length) {
            out.push((intro ? [intro] : []).concat(head, grp).join('\\n')); grp = [];
          }
          grp.push(row);
        }
        if (grp.length || !body.length) out.push((intro ? [intro] : []).concat(head, grp).join('\\n'));
        continue;
      }
      if (cur.join('\\n').length + ln.length > MAX && cur.length) flush();
      cur.push(ln); i++;
    }
    flush();
    return out;
  };
  const splitDoc = (md) => {
    const lines = (md || '').split('\\n');
    const hasArt = lines.some((l) => ART.test(l));
    const heads = {}; const units = []; let cur = null;
    const start = (path, kind) => { cur = [path, kind, []]; units.push(cur); };
    const headPath = () => Object.keys(heads).map(Number).sort((a, b) => a - b).map((k) => heads[k]);
    start([], 'section');
    for (let ln of lines) {
      const m = HEAD.exec(ln);
      if (m && realHead(m[2])) {
        const lvl = m[1].length; const txt = m[2].trim().replace(/^\\*+|\\*+$/g, '');
        for (const k of Object.keys(heads)) if (Number(k) >= lvl) delete heads[k];
        heads[lvl] = txt; start(headPath(), 'section'); continue;
      }
      if (m) ln = m[2];
      const a = ART.exec(ln);
      if (hasArt && a) { start(headPath().concat([a[1]]), 'article'); cur[2].push(ln); continue; }
      const n = NUM.exec(ln);
      if (!hasArt && n && cur[2].join('\\n').length >= TARGET) start(headPath().concat([n[1]]), 'section');
      cur[2].push(ln);
    }
    const out = [];
    for (const [path, kind, ls] of units) {
      const body = ls.join('\\n').trim();
      if (!body) continue;
      const pieces = body.length > MAX ? chunks(ls) : [body];
      for (const p of pieces) {
        const isTable = (p.match(/\\n\\|/g) || []).length >= 2 && p.replace(/\\|[^\\n]*/g, '').trim().length < 40;
        out.push([path, isTable ? 'table' : kind, p]);
      }
    }
    const merged = []; let carry = '';
    for (let [path, kind, text] of out) {
      if (carry) { text = carry + '\\n' + text; carry = ''; }
      if (text.length < 30 && kind !== 'article') { carry = text; continue; }
      merged.push([path, kind, text]);
    }
    if (carry && merged.length) merged[merged.length - 1][2] += '\\n' + carry;
    else if (carry) merged.push([[], 'section', carry]);
    return merged;
  };
  const docs = [['body', null, null, policy.body_md]];
  const atts = await api.object('brightrule_policy_attachment').find({
    where: { policy: policyId }, fields: ['label', 'title', 'body_md', 'sort_no'], orderBy: [{ field: 'sort_no', order: 'asc' }], limit: 500,
  });
  for (const a of atts) {
    let label = a.label, title = a.title, buf = [];
    for (const ln of (a.body_md || '').split('\\n')) {
      const m = EMBED.exec(ln);
      if (m && m[1].replace(/ /g, '') !== (label || '').replace(/ /g, '')) {
        docs.push(['attachment', label, title, buf.join('\\n')]);
        label = m[1].replace(/ /g, ''); title = m[2].trim() || m[1]; buf = [];
      }
      buf.push(ln);
    }
    docs.push(['attachment', label, title, buf.join('\\n')]);
  }
  const hash = (s) => { let h1 = 0x811c9dc5, h2 = 0x01000193; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 + c, 2246822519) >>> 0; } return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + s.length.toString(16); };
  let seq = 0;
  for (const [origin, alabel, atitle, md] of docs) {
    if (!md || !md.trim()) continue;
    const src = origin === 'attachment' ? (alabel || '') + '《' + (atitle || '') + '》' : '';
    for (let [path, kind, text] of splitDoc(md)) {
      seq++;
      if (origin === 'attachment' && kind !== 'article' && text.replace(/[|\\-:\\s]/g, '').length < 60) kind = 'form';
      const prefix = '【' + [unitName, policy.title, src].filter(Boolean).join('｜') + '】' + path.join(' > ');
      rows.push({
        title: (path.length ? path[path.length - 1] : (alabel || '正文')).slice(0, 200),
        policy: policyId, owning_unit: unitId || null, origin, attachment_label: alabel || null,
        path: path.join(' > ').slice(0, 500), kind, seq,
        section_key: (policyId + '|' + (alabel || '') + '|' + (kind === 'article' ? path.slice(0, -1) : path).join(' > ')).slice(0, 300),
        clause_hash: hash(text.replace(/\\s+/g, '')),
        content: prefix + '\\n' + text,
      });
    }
  }
}
const val = (o, k) => { const v = pick(o, k); return v === undefined || v === '' ? null : v; };
const bySeq = {}; const stale = [];
for (const c of existing) {
  if (bySeq[c.seq] || !(c.seq >= 1 && c.seq <= rows.length)) stale.push(c.id); else bySeq[c.seq] = c;
}
let writes = 0; let done = true;
const step = async (fn) => { if (Date.now() > deadline) { done = false; return; } await fn(); writes++; };
for (const id of stale) { if (!done) break; await step(() => clauses.delete({ where: { id } })); }
for (const r of rows) {
  if (!done) break;
  const c = bySeq[r.seq];
  if (!c) await step(() => clauses.insert(r));
  else if (!KEYS.every((k) => val(c, k) === val(r, k))) await step(() => clauses.update(Object.assign({ id: c.id }, r)));
}
return { done, writes, policy };
};
const markPolicy = async (api, policy, done) => {
  const state = done ? 'synced' : 'pending';
  if (policy && policy.clause_sync_state !== state) await api.object('brightrule_policy').update({ id: policy.id, clause_sync_state: state });
};
`;

/**
 * The hook body: recut the clauses of the policy that changed, writing for at
 * most HOOK_BUDGET_MS so the save is never cut off at the sandbox's 30 s
 * limit. A policy left unfinished stays 待同步 for {@link PolicyClauseSyncJob}.
 */
export const HOOK_BUDGET_MS = 20000;
export const CLAUSE_SYNC_SOURCE = CLAUSE_CORE + `
const isAtt = ctx.object === 'brightrule_policy_attachment';
let policyId;
if (isAtt) {
  policyId = pick(ctx.result, 'policy') || pick(ctx.input, 'policy') || pick(ctx.previous, 'policy');
  if (!policyId && ctx.result && ctx.result.id) {
    const a = await ctx.api.object('brightrule_policy_attachment').findOne({ where: { id: ctx.result.id } });
    policyId = pick(a, 'policy');
  }
} else {
  const inp = ctx.input || {};
  if (ctx.event === 'afterUpdate' && !['body_md', 'title', 'owning_unit', 'status'].some((k) => k in inp)) return;
  policyId = (ctx.result && ctx.result.id) || (ctx.previous && ctx.previous.id) || inp.id;
}
if (!policyId) return;
const r = await syncClauses(ctx.api, policyId, Date.now() + ${HOOK_BUDGET_MS});
await markPolicy(ctx.api, r.policy, r.done);
`;

/**
 * The job body: finish every policy that is not 已同步, one at a time, for at
 * most JOB_BUDGET_MS a run. Read-only for a policy whose clauses already match.
 */
export const JOB_BUDGET_MS = 240000;
export const CLAUSE_SWEEP_SOURCE = CLAUSE_CORE + `
const deadline = Date.now() + ${JOB_BUDGET_MS};
const policies = api => api.object('brightrule_policy');
let checked = 0, finished = 0, writes = 0;
while (Date.now() < deadline) {
  const batch = await policies(ctx.api).find({
    where: { status: 'published', $or: [{ clause_sync_state: 'pending' }, { clause_sync_state: null }] },
    fields: ['id'], orderBy: [{ field: 'id', order: 'asc' }], limit: 20,
  });
  if (!batch.length) break;
  for (const p of batch) {
    if (Date.now() >= deadline) break;
    const r = await syncClauses(ctx.api, p.id, deadline);
    writes += r.writes; checked++;
    if (!r.done) break;
    await markPolicy(ctx.api, r.policy || { id: p.id }, true);
    finished++;
  }
}
return { checked, finished, writes };
`;

const BODY = { language: 'js' as const, source: CLAUSE_SYNC_SOURCE, capabilities: ['api.read' as const, 'api.write' as const], timeoutMs: 30000 };

/** A policy's body, title, unit or status changed: recut its clauses. */
export const PolicyClauseSyncHook = defineHook({
  name: 'brightrule_policy_clause_sync',
  object: 'brightrule_policy',
  events: ['afterInsert', 'afterUpdate'],
  runAs: 'system',
  body: BODY,
  onError: 'log',
});

/** An attachment was added, changed or removed: recut its policy's clauses. */
export const PolicyAttachmentClauseSyncHook = defineHook({
  name: 'brightrule_attachment_clause_sync',
  object: 'brightrule_policy_attachment',
  events: ['afterInsert', 'afterUpdate', 'afterDelete'],
  runAs: 'system',
  body: BODY,
  onError: 'log',
});

/**
 * A save that changes what the clauses are cut from marks the policy 待同步
 * before it is written, so a recut that fails or is cut short still leaves the
 * policy for the job. The clause-sync hook sets 已同步 once it finishes.
 */
export const PolicyClauseStaleHook = defineHook({
  name: 'brightrule_policy_clause_stale',
  object: 'brightrule_policy',
  events: ['beforeUpdate'],
  handler: async (ctx: HookContext) => {
    // The write payload: `ctx.input` itself in a lowered body, `ctx.input.data`
    // for a bundled handler. A policy has no field named `data`.
    const input = ctx.input as Record<string, unknown> | undefined;
    const nested = input?.data;
    const data = (nested && typeof nested === 'object' && !Array.isArray(nested) ? nested : input) as
      | Record<string, unknown>
      | undefined;
    if (!data) return;
    if (['body_md', 'title', 'owning_unit', 'status'].some((k) => k in data)) data.clause_sync_state = 'pending';
  },
});

/**
 * Finishes what a save could not: every published policy that is not 已同步
 * — a large one the hook stopped at its budget, one whose recut failed, and
 * every policy loaded before the clause table existed. One run at a time (the
 * scheduler skips a tick while the last run is still going), at most
 * JOB_BUDGET_MS of work a run, so the clause writes and the embedding they
 * trigger stay a single serial stream. A policy whose clauses already match
 * costs reads only.
 *
 * It runs only where the deployment runs package-authored scheduled work
 * (cloud: the plan; elsewhere OS_AUTOMATION_SCHEDULED_WORK_ENABLED). Without
 * it, a save still cuts every policy that fits the hook's budget.
 */
export const PolicyClauseSyncJob = defineJob({
  name: 'brightrule_policy_clause_sync',
  label: '制度条款同步',
  description: '把未同步的已发布制度切成条款（大制度一次保存切不完的、导入时还没有条款表的）',
  schedule: { type: 'interval', intervalMs: 120000 },
  body: { language: 'js', source: CLAUSE_SWEEP_SOURCE, capabilities: ['api.read', 'api.write'] },
  timeoutMs: JOB_BUDGET_MS + 60000,
});
