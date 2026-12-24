import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BrightRuleSeedData } from '../seed.js';
import { ARTICLES } from '../seed-articles.js';
import { CHARS_PER_TOKEN, countChars, estimateTokens, type ArticleIndexEntry } from '../document-text.js';

type Row = Record<string, unknown>;

const rows = (object: string) => (BrightRuleSeedData.find((s) => s.object === object)?.records ?? []) as Row[];
const attachments = rows('brightrule_policy_attachment');
const policies = rows('brightrule_policy');
/** The body originals: a second, update-only dataset on the policy object. */
const policyOriginals = (BrightRuleSeedData.filter((s) => s.object === 'brightrule_policy')[1]?.records ?? []) as Row[];
/** The rest of the demo library: dev only, after the ten (src/data/library/). */
const libraryPolicies = (BrightRuleSeedData.filter((s) => s.object === 'brightrule_policy')[2]?.records ?? []) as Row[];
const libraryAttachments = (BrightRuleSeedData.filter((s) => s.object === 'brightrule_policy_attachment')[1]?.records ?? []) as Row[];
const packageRoot = fileURLToPath(new URL('../../../', import.meta.url));

describe('the seeded policy bodies', () => {
  it('seed no version, relation or clause object: the body is on the policy (brightrule#45, #19)', () => {
    expect(BrightRuleSeedData.map((s) => s.object).sort()).toEqual([
      'brightrule_policy',
      'brightrule_policy',
      'brightrule_policy',
      'brightrule_policy_attachment',
      'brightrule_policy_attachment',
      'brightrule_policy_suggestion',
      'sys_business_unit',
    ]);
  });

  it('give every policy a body and the fields of its info table', () => {
    for (const p of policies) {
      expect(String(p.body_md ?? ''), String(p.title)).not.toBe('');
      expect(String(p.doc_no ?? ''), String(p.title)).toMatch(/〔\d{4}〕\d+号$/);
      expect(p).not.toHaveProperty('current_version');
    }
  });

  it("index every article of the policy at the offsets where the body holds it", () => {
    for (const p of policies) {
      const body = Array.from(String(p.body_md));
      const index = p.article_index as ArticleIndexEntry[];
      const own = ARTICLES.filter(([policy]) => policy === p.title);
      expect(index.map((e) => e.article)).toEqual(own.map(([, no]) => no));
      index.forEach((entry, i) => {
        const span = body.slice(...entry.redacted).join('');
        expect(span.startsWith(`**${entry.article}**`)).toBe(true);
        expect(span.endsWith(own[i][3])).toBe(true);
      });
    }
  });

  it('read like full policies: chapters in every issued one, and tables in the text', () => {
    for (const p of policies.filter((x) => x.issuance_type === 'issue')) {
      const index = p.article_index as ArticleIndexEntry[];
      expect(index.length, String(p.title)).toBeGreaterThanOrEqual(20);
      expect(new Set(index.map((e) => e.chapter)).size, String(p.title)).toBeGreaterThanOrEqual(5);
      for (const c of new Set(index.map((e) => e.chapter))) expect(String(p.body_md)).toContain(`\n## ${c}\n`);
    }
    expect(policies.filter((p) => /^\|---/m.test(String(p.body_md))).length).toBeGreaterThanOrEqual(6);
  });

  it('count characters and estimate tokens from the stored text', () => {
    for (const row of [...policies, ...attachments]) {
      const text = row.body_md as string | undefined;
      if ('has_text' in row) expect(row.has_text).toBe(Boolean(text));
      expect(row.text_chars).toBe(text ? countChars(text) : 0);
      expect(row.text_tokens).toBe(text ? Math.ceil(countChars(text) / CHARS_PER_TOKEN) : 0);
    }
  });

  it('carry a synthetic original whose SHA-256 is the content hash, one per policy', () => {
    expect(policyOriginals.map((o) => o.policy_no)).toEqual(policies.map((p) => p.policy_no));
    for (const p of policies) expect(p).not.toHaveProperty('original_file');
    for (const row of [...policyOriginals, ...attachments]) {
      const ref = row.original_file as { $file: string };
      const bytes = readFileSync(packageRoot + ref.$file);
      expect(bytes.toString('utf8').startsWith('【合成示例原件】')).toBe(true);
      expect(row.content_hash, ref.$file).toBe(createHash('sha256').update(bytes).digest('hex'));
    }
  });
});

describe("the seeded policies' source fields (brightrule#52)", () => {
  const units = rows('sys_business_unit');

  it('seed synthetic business units: a group, its subsidiaries, and a branch under one of them', () => {
    const [group, ...subsidiaries] = units;
    expect(group.parent_business_unit_id).toBeUndefined();
    expect(subsidiaries.length).toBeGreaterThanOrEqual(2);
    for (const u of units) expect(String(u.name)).toMatch(/^示例/);
    expect(subsidiaries.filter((u) => u.parent_business_unit_id === group.name).length).toBeGreaterThanOrEqual(2);
    // Each unit's parent is seeded before it.
    subsidiaries.forEach((u, i) => expect(units.slice(0, i + 1).map((x) => x.name)).toContain(u.parent_business_unit_id));
  });

  it('give every policy a seeded owning unit, at least two of them in use', () => {
    const names = units.map((u) => u.name);
    for (const p of policies) expect(names, String(p.title)).toContain(p.owning_unit);
    expect(new Set(policies.map((p) => p.owning_unit)).size).toBeGreaterThanOrEqual(2);
  });

  it('cover 印发, 转发 and 参照执行; a forwarded or followed policy names its group policy', () => {
    expect(new Set(policies.map((p) => p.issuance_type))).toEqual(new Set(['issue', 'forward', 'reference']));
    const numbers = policies.map((p) => p.policy_no);
    for (const p of policies.filter((p) => p.issuance_type !== 'issue')) {
      expect(numbers, String(p.title)).toContain(p.parent_policy);
      const parent = policies.find((q) => q.policy_no === p.parent_policy)!;
      expect(parent.owning_unit).toBe(units[0].name);
    }
  });

  it('mark 试行 from the title, as the trial hook would, with one trial policy at least', () => {
    for (const p of policies) expect(p.is_trial, String(p.title)).toBe(/试行|暂行/.test(String(p.title)));
    expect(policies.some((p) => p.is_trial)).toBe(true);
  });

  it('date the issuing notice no later than the policy takes effect', () => {
    for (const p of policies) {
      expect(String(p.issued_date ?? ''), String(p.title)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(String(p.issued_date) <= String(p.effective_date), String(p.title)).toBe(true);
    }
  });
});

describe("the seeded policies' class and level (brightrule#54)", () => {
  it('derive 制度大类 from 制度分类, as the class hook would', () => {
    for (const p of policies) {
      const expected = p.category === 'governance' ? 'governance' : p.category === 'party' ? 'party' : 'operations';
      expect(p.category_group, String(p.title)).toBe(expected);
    }
  });

  it('cover all three classes and all three levels', () => {
    expect(new Set(policies.map((p) => p.category_group))).toEqual(new Set(['governance', 'operations', 'party']));
    expect(new Set(policies.map((p) => p.policy_level))).toEqual(new Set(['level_1', 'level_2', 'level_3']));
  });
});

describe('the seeded attachments', () => {
  it('hang under their policy itself: tables with text and forms without', () => {
    expect(attachments.map((d) => [d.policy, d.label, d.sort_no, d.has_text, d.has_images])).toEqual([
      ['FIN-001', '附件1', 1, true, false],
      ['FIN-001', '附件2', 2, false, true],
      ['CMP-005', '附件1', 1, true, false],
      ['CMP-004', '附件1', 1, false, false],
    ]);
    // Every 附件N a body refers to is there.
    for (const p of policies) {
      const own = attachments.filter((a) => a.policy === p.policy_no).map((a) => a.label);
      for (const [label] of String(p.body_md).matchAll(/附件\d+/g)) expect(own, String(p.title)).toContain(label);
    }
    for (const d of attachments) {
      expect(d).not.toHaveProperty('policy_version');
      expect(d).not.toHaveProperty('attachment_class');
      expect(d).not.toHaveProperty('is_current');
    }
    expect(attachments[1].body_md).toBeUndefined();
  });
});

describe('the demo library (src/data/library/)', () => {
  const all = [...policies, ...libraryPolicies];
  const byNo = new Map(all.map((p) => [p.policy_no, p]));

  it('makes a hundred policies in dev, and only in dev', () => {
    expect(all).toHaveLength(100);
    expect(byNo.size).toBe(100);
    for (const s of BrightRuleSeedData.filter((d) => d.records === (libraryPolicies as never) || d.records === (libraryAttachments as never))) {
      expect(s.env).toEqual(['dev']);
    }
  });

  it('covers the group and several subsidiaries, with a same-named policy and an abolished former version', () => {
    const units = new Set(rows('sys_business_unit').map((u) => u.name));
    for (const p of all) expect(units, String(p.policy_no)).toContain(p.owning_unit);
    for (const u of units) expect(all.filter((p) => p.owning_unit === u).length, String(u)).toBeGreaterThan(0);
    const name = (p: Row) => String(p.title).replace(/（\d{4}年版）$/, '');
    const same = (p: Row, q: Row) => p !== q && name(p) === name(q);
    expect(all.filter((p) => all.some((q) => same(p, q) && p.owning_unit !== q.owning_unit)).length).toBeGreaterThanOrEqual(10);
    expect(all.filter((p) => p.status === 'abolished' && all.some((q) => same(p, q) && q.status === 'published')).length).toBeGreaterThanOrEqual(4);
  });

  it('resolves every parent policy, every attachment and every 附件N', () => {
    for (const p of libraryPolicies) {
      if (p.parent_policy) expect(byNo.has(p.parent_policy), String(p.policy_no)).toBe(true);
      const own = libraryAttachments.filter((a) => a.policy === p.policy_no).map((a) => a.label);
      for (const [label] of String(p.body_md).matchAll(/附件\d+/g)) expect(own, String(p.policy_no)).toContain(label);
    }
    for (const a of libraryAttachments) expect(byNo.has(a.policy), String(a.title)).toBe(true);
  });

  it('gives every policy a body whose articles are indexed where it holds them', () => {
    for (const p of libraryPolicies) {
      const body = Array.from(String(p.body_md));
      const index = p.article_index as ArticleIndexEntry[];
      expect(index.length, String(p.policy_no)).toBeGreaterThanOrEqual(p.issuance_type === 'issue' ? 5 : 1);
      for (const e of index) expect(body.slice(...e.redacted).join('').startsWith(`**${e.article}**`), `${p.policy_no} ${e.article}`).toBe(true);
    }
  });
});

describe('the token estimate', () => {
  it('rounds characters / CHARS_PER_TOKEN up, counting code points', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('一二三')).toBe(Math.ceil(3 / CHARS_PER_TOKEN));
    expect(countChars('𠀀a')).toBe(2);
  });
});
