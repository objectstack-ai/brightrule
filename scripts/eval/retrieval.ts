#!/usr/bin/env -S npx tsx
/**
 * Does the clause search put the right policy, and the right clause, in the
 * first results? No model answers here: each question is searched as asked.
 *
 *   EMBED_BASE_URL=http://localhost:8000/v1 EMBED_MODEL=bge-small-zh-v1.5 \
 *     npx tsx scripts/eval/retrieval.ts [--corpus FILE] [--questions FILE] [--type a,b] [--langs zh-zh] [--out FILE]
 *
 * It repeats what the app does (src/knowledge/policy-clause.knowledge-source.ts):
 * every published policy is cut by the app's own clause hook, each clause is one
 * passage, passages are ranked by cosine similarity, only the asker's unit chain
 * is searched, and identical clauses (`clause_hash`) count once. Any
 * OpenAI-compatible `/embeddings` endpoint will do (`EMBED_API_KEY` when it
 * needs one; `EMBED_QUERY_PREFIX` for models that want one before a question).
 *
 * Left out: questions with no right clause (「无依据」 and permission questions),
 * and questions already pinned to one policy. Policies restricted to an audience
 * are left out of the corpus too, as the demo never seeds them. `--langs` names
 * the question-policy languages to ask, Chinese on Chinese when absent; the
 * English sample is `--langs en-en,zh-en,en-zh`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { CLAUSE_SYNC_SOURCE } from '../../src/qa/policy-clause.hook.js';
import { unitChain } from './corpus/units.js';
import { Corpus, type CorpusPolicy, type Question, QuestionSet } from './schema.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (name: string, def = '') => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : def;
};

const BASE_URL = process.env.EMBED_BASE_URL;
const MODEL = process.env.EMBED_MODEL;
if (!BASE_URL || !MODEL) throw new Error('set EMBED_BASE_URL and EMBED_MODEL');

export interface Clause {
  policy: string;
  unit: string;
  /** 第X条, or the attachment's label. */
  article: string;
  hash: string;
  content: string;
}

const sync = new Function('ctx', `return (async (ctx) => {${CLAUSE_SYNC_SOURCE}})(ctx)`) as (ctx: unknown) => Promise<void>;

/** The clauses the app's own hook cuts a policy into. */
async function cut(p: CorpusPolicy, unitName: string): Promise<Clause[]> {
  const rows: Array<Record<string, unknown>> = [];
  const policy = { id: p.key, title: p.title, status: p.status, owning_unit: p.unit, policy_level: p.policy_level, body_md: p.body_md };
  const object = (name: string) => ({
    find: async () => (name === 'brightrule_policy_attachment' ? p.attachments : []),
    findOne: async () => (name === 'brightrule_policy' ? policy : { id: p.unit, name: unitName }),
    insert: async (r: Record<string, unknown>) => { rows.push(r); },
  });
  await sync({ object: 'brightrule_policy', event: 'afterInsert', result: { id: p.key }, input: {}, api: { object } });
  return rows.map((r) => ({
    policy: p.key,
    unit: p.unit,
    article: String(r.origin === 'attachment' ? r.attachment_label : String(r.path).split(' > ').at(-1)),
    hash: String(r.clause_hash),
    content: String(r.content),
  }));
}

/** Unit vectors for texts, kept on disk by model and text so a second run costs nothing. */
async function embed(texts: string[]): Promise<Float32Array[]> {
  const dir = path.join(HERE, 'generated', 'embeddings', MODEL!.replace(/[^\w.-]+/g, '_'));
  fs.mkdirSync(dir, { recursive: true });
  const file = (t: string) => path.join(dir, createHash('sha256').update(t).digest('hex'));
  const missing = [...new Set(texts)].filter((t) => !fs.existsSync(file(t)));
  const BATCH = 64;
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH);
    const res = await fetch(`${BASE_URL!.replace(/\/$/, '')}/embeddings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(process.env.EMBED_API_KEY ? { authorization: `Bearer ${process.env.EMBED_API_KEY}` } : {}) },
      body: JSON.stringify({ model: MODEL, input: batch }),
    });
    if (!res.ok) throw new Error(`embeddings: ${res.status} ${(await res.text()).slice(0, 300)}`);
    const { data } = (await res.json()) as { data: Array<{ index: number; embedding: number[] }> };
    for (const d of data) {
      const norm = Math.hypot(...d.embedding);
      fs.writeFileSync(file(batch[d.index]), Buffer.from(Float32Array.from(d.embedding, (x) => x / norm).buffer));
    }
    if ((i / BATCH) % 40 === 0) console.error(`embedded ${Math.min(i + BATCH, missing.length)} / ${missing.length}`);
  }
  return texts.map((t) => {
    const b = fs.readFileSync(file(t));
    return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  });
}

const dot = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

interface Hit {
  question: Question;
  top: Clause[];
  /** Rank (1…) of the first clause of an expected policy, and of the first expected clause; null when neither is in the first ten. */
  policyRank: number | null;
  clauseRank: number | null;
  /** Of the expected policies / clauses, how many are in the first eight. */
  policies8: number;
  clauses8: number;
}

const corpus = Corpus.parse(JSON.parse(fs.readFileSync(flag('--corpus', path.join(HERE, 'generated', 'corpus.json')), 'utf8')));
const set = QuestionSet.parse(JSON.parse(fs.readFileSync(flag('--questions', path.join(HERE, 'generated', 'questions.json')), 'utf8')));
const types = flag('--type').split(',').filter(Boolean);
const langs = flag('--langs', 'zh-zh').split(',');
const known = new Set(corpus.policies.map((p) => p.key));
const questions = set.questions.filter(
  (q) =>
    langs.includes(`${q.question_lang}-${q.policy_lang}`) && q.type !== 'permission' && q.type !== 'pinned' && q.expected_articles.length > 0 &&
    q.expected_policies.every((k) => known.has(k)) && (types.length === 0 || types.includes(q.type)),
);

const unitName = new Map(corpus.units.map((u) => [u.code, u.name]));
const clauses: Clause[] = [];
for (const p of corpus.policies) if (p.status === 'published' && !p.restricted_to) clauses.push(...(await cut(p, unitName.get(p.unit) ?? '')));
const vectors = await embed(clauses.map((c) => c.content));
const prefix = process.env.EMBED_QUERY_PREFIX ?? '';
const asked = await embed(questions.map((q) => prefix + q.question));

const personas = new Map(corpus.personas.map((p) => [p.id, p]));
const TOP = 10;
const hits: Hit[] = questions.map((q, i) => {
  const unit = personas.get(q.persona)!.unit;
  const chain = new Set(unitChain(unit, corpus.units));
  const ranked = clauses
    .map((c, j) => ({ c, j }))
    .filter(({ c }) => !unit || chain.has(c.unit))
    .map(({ c, j }) => ({ c, s: dot(asked[i], vectors[j]) }))
    .sort((a, b) => b.s - a.s);
  const seen = new Set<string>();
  const top: Clause[] = [];
  for (const { c } of ranked) {
    if (seen.has(c.hash)) continue;
    seen.add(c.hash);
    top.push(c);
    if (top.length === TOP) break;
  }
  const rank = (ok: (c: Clause) => boolean) => { const r = top.findIndex(ok); return r < 0 ? null : r + 1; };
  const isClause = (c: Clause, a: { policy: string; article: string }) => c.policy === a.policy && c.article === a.article;
  const eight = top.slice(0, 8);
  return {
    question: q,
    top,
    policyRank: rank((c) => q.expected_policies.includes(c.policy)),
    clauseRank: rank((c) => q.expected_articles.some((a) => isClause(c, a))),
    policies8: q.expected_policies.filter((k) => eight.some((c) => c.policy === k)).length / q.expected_policies.length,
    clauses8: q.expected_articles.filter((a) => eight.some((c) => isClause(c, a))).length / q.expected_articles.length,
  };
});

const pct = (n: number, of: number) => `${((100 * n) / of).toFixed(1)}%`;
const line = (name: string, hs: Hit[]) => {
  const at = (f: (h: Hit) => number | null, k: number) => pct(hs.filter((h) => { const r = f(h); return r !== null && r <= k; }).length, hs.length);
  const mean = (f: (h: Hit) => number) => pct(hs.reduce((a, h) => a + f(h), 0), hs.length);
  return `| ${[name, hs.length, at((h) => h.policyRank, 1), at((h) => h.policyRank, 3), at((h) => h.policyRank, 8), mean((h) => h.policies8), at((h) => h.clauseRank, 1), at((h) => h.clauseRank, 3), at((h) => h.clauseRank, 8), mean((h) => h.clauses8)].join(' | ')} |`;
};

const report = [
  `# 检索命中率 · ${MODEL} · 语料 ${corpus.version}`,
  '',
  `${clauses.length} 个条款，来自 ${new Set(clauses.map((c) => c.policy)).size} 份已发布制度；每题原样检索一次，只查提问人的单位链。`,
  '',
  '| 题型 | 题数 | 制度 @1 | 制度 @3 | 制度 @8 | 制度找全率 @8 | 条款 @1 | 条款 @3 | 条款 @8 | 条款找全率 @8 |',
  '|---|---|---|---|---|---|---|---|---|---|',
  line('合计', hits),
  ...[...new Set(hits.map((h) => h.question.type))].map((t) => line(t, hits.filter((h) => h.question.type === t))),
  '',
].join('\n');
console.log(report);
const out = flag('--out');
if (out) {
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(hits.map(({ question: q, top, ...h }) => ({ id: q.id, type: q.type, question: q.question, expected: q.expected_articles, ...h, top: top.map((c) => `${c.policy} ${c.article}`) })), null, 1));
}
