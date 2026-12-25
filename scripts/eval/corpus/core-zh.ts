/**
 * The Chinese core of the evaluation corpus: the app's demo library
 * (src/data). Its ten hand-written policies are read from the seed's rows and
 * keep `origin: 'seed'`; the rest is `LIBRARY`, which the seed loads too,
 * except for the 限定范围 policies that only the evaluation holds. So the
 * corpus never drifts from what the demo shows.
 */
import { BrightRuleSeedData } from '../../../src/data/seed.js';
import type { ArticleIndexEntry } from '../../../src/data/document-text.js';
import type { CorpusPolicy } from '../schema.js';
import { categoryGroup, type BuiltPolicy } from '../../../src/data/library/build-policy.js';
import { LIBRARY } from '../../../src/data/library/index.js';
import { UNIT_NAME } from './units.js';

type Row = Record<string, unknown>;

// ── The seed's ten hand-written policies ────────────────────────────────────

const UNIT_BY_NAME = Object.fromEntries(Object.entries(UNIT_NAME).map(([code, name]) => [name, code]));
const seedRows = (object: string) =>
  (BrightRuleSeedData.find((s) => s.object === object)?.records ?? []) as Row[];

function seedPolicies(): BuiltPolicy[] {
  const attachments = seedRows('brightrule_policy_attachment');
  const policies = seedRows('brightrule_policy');
  return policies.map((p) => {
    const index = p.article_index as ArticleIndexEntry[];
    const policy: CorpusPolicy = {
      key: String(p.policy_no),
      title: String(p.title),
      unit: UNIT_BY_NAME[String(p.owning_unit)],
      lang: 'zh',
      status: p.status as CorpusPolicy['status'],
      issuance_type: (p.issuance_type as CorpusPolicy['issuance_type']) ?? 'issue',
      ...(p.parent_policy ? { parent: String(p.parent_policy) } : {}),
      doc_no: String(p.doc_no),
      issuing_unit: String(p.issuing_unit),
      category: String(p.category),
      category_group: categoryGroup(String(p.category)),
      ...(p.policy_level ? { policy_level: p.policy_level as CorpusPolicy['policy_level'] } : {}),
      department: String(p.department),
      addressees: String(p.addressees),
      issued_date: String(p.issued_date),
      effective_date: String(p.effective_date),
      summary: String(p.summary),
      is_trial: Boolean(p.is_trial),
      body_md: String(p.body_md),
      article_index: index,
      attachments: attachments
        .filter((a) => a.policy === p.policy_no)
        .map((a) => ({
          label: String(a.label),
          title: String(a.title),
          sort_no: Number(a.sort_no),
          ...(a.body_md ? { body_md: String(a.body_md) } : {}),
        })),
      origin: 'seed',
    };
    return { policy, articles: Object.fromEntries(index.map((e) => [e.article, e.article])) };
  });
}

export function coreZh(): BuiltPolicy[] {
  return [...seedPolicies(), ...LIBRARY];
}
