import { describe, it, expect } from 'vitest';
import { assembleBody } from '../../data/document-text.js';
import { CLAUSE_SYNC_SOURCE } from '../policy-clause.hook.js';

const run = new Function('ctx', `return (async (ctx) => {${CLAUSE_SYNC_SOURCE}})(ctx)`) as (ctx: unknown) => Promise<void>;

function fakeCtx(policy: Record<string, unknown>, attachments: Record<string, unknown>[], existing: { id: string; seq: number }[] = []) {
  const writes = { inserted: [] as any[], updated: [] as any[], deleted: [] as string[] };
  const api = {
    object: (name: string) => ({
      find: async (q: any) => (name === 'brightrule_policy_clause' ? existing : attachments.filter((a) => a.policy === q.where.policy)),
      findOne: async () => (name === 'brightrule_policy' ? policy : { id: 'u1', name: '某单位' }),
      insert: async (r: any) => { writes.inserted.push(r); },
      update: async (r: any) => { writes.updated.push(r); },
      delete: async (q: any) => { writes.deleted.push(...q.where.id.$in); },
    }),
  };
  return { ctx: { object: 'brightrule_policy', event: 'afterInsert', result: { id: policy.id }, input: {}, api }, writes };
}

const BODY = ['# 某制度', '## 第一章 总则', '**第一条** 为规范管理，制定本办法。', '**第二条** 标准见下表。', '', '| 类别 | 标准 |', '|---|---|', '| 甲 | 100 |', '', '注：甲类指某类情形。', '## 第二章 附则', '**第三条** 本办法自发布之日起施行。'].join('\n');

describe('制度条款同步', () => {
  it('cuts one clause per article, keeps a table and its note with its article, prefixes unit and policy', async () => {
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某制度', status: 'published', owning_unit: 'u1', body_md: BODY }, []);
    await run(ctx);
    expect(writes.inserted.map((r) => r.title)).toEqual(['第一条', '第二条', '第三条']);
    const second = writes.inserted[1].content as string;
    expect(second.startsWith('【某单位｜某制度】某制度 > 第一章 总则 > 第二条')).toBe(true);
    expect(second).toContain('| 甲 | 100 |');
    expect(second).toContain('注：甲类指某类情形。');
  });

  it('cuts articles numbered in the thousands (a code such as 民法典)', async () => {
    const body = ['# 某法典', '## 第二章 结婚', '**第一千零四十六条** 甲。', '**第一千一百一十八条** 乙。'].join('\n');
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某法典', status: 'published', owning_unit: null, policy_level: 'national_rule', body_md: body }, []);
    await run(ctx);
    expect(writes.inserted.map((r) => r.title)).toEqual(['第一千零四十六条', '第一千一百一十八条']);
  });

  it('splits an attachment at a table whose first cell names another attachment', async () => {
    const att = { policy: 'p1', label: '附件1', title: '甲表', sort_no: 1, body_md: ['# 附件1：甲表', '| 项目 | 内容 |', '|---|---|', '| 名称 | 某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某 |', '', '| # 附件2<br>乙表 |  |', '|---|---|', '| 申报单位 | 某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某 |'].join('\n') };
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某制度', status: 'published', owning_unit: 'u1', body_md: BODY }, [att]);
    await run(ctx);
    const labels = writes.inserted.filter((r) => r.origin === 'attachment').map((r) => r.attachment_label);
    expect(labels).toContain('附件1');
    expect(labels).toContain('附件2');
  });

  it('updates in place, inserts the new tail and deletes the leftover tail', async () => {
    const existing = [1, 2, 3, 4, 5].map((n) => ({ id: `c${n}`, seq: n }));
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某制度', status: 'published', owning_unit: 'u1', body_md: BODY }, [], existing);
    await run(ctx);
    expect(writes.updated.map((r) => r.id)).toEqual(['c1', 'c2', 'c3']);
    expect(writes.inserted).toHaveLength(0);
    expect(writes.deleted).toEqual(['c4', 'c5']);
  });

  it('clears the clauses of a policy that is not published', async () => {
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某制度', status: 'draft', owning_unit: 'u1', body_md: BODY }, [], [{ id: 'c1', seq: 1 }]);
    await run(ctx);
    expect(writes.inserted).toHaveLength(0);
    expect(writes.deleted).toEqual(['c1']);
  });

  it('labels an external rule by its level instead of a unit', async () => {
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某某条例', status: 'published', owning_unit: null, policy_level: 'national_rule', body_md: BODY }, []);
    await run(ctx);
    expect((writes.inserted[0].content as string).startsWith('【国家规定｜某某条例】')).toBe(true);
    expect(writes.inserted[0].owning_unit).toBeNull();
  });

  it('recuts when only the level changes', async () => {
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某某条例', status: 'published', owning_unit: null, policy_level: 'provincial_rule', body_md: BODY }, []);
    (ctx as any).event = 'afterUpdate';
    (ctx as any).input = { policy_level: 'provincial_rule' };
    await run(ctx);
    expect((writes.inserted[0].content as string).startsWith('【省级规定｜某某条例】')).toBe(true);
  });
});

describe('检索分段', () => {
  const para = (c: string, n: number) => c.repeat(n - 1) + '。';
  const LONG = ['**第一条** 总述。', '', para('甲', 200), '', para('乙', 200), '', para('丙', 200)].join('\n');
  const TABLE = ['**第二条** ' + para('丁', 250), '', '| 档次 | 标准 |', '|---|---|', ...Array.from({ length: 20 }, (_, i) => `| 第${i + 1}档 | ${i}00 元 |`)].join('\n');
  const DOC = ['## 第一章 总则', LONG, TABLE, '**第三条** 短条。'].join('\n');
  const cut = async (clause_max_chars: number | null | undefined, body_md = DOC, atts: Record<string, unknown>[] = []) => {
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某制度', status: 'published', owning_unit: 'u1', body_md, clause_max_chars }, atts);
    await run(ctx);
    return writes.inserted;
  };

  it('cuts as before when empty, and the same at 800', async () => {
    const base = await cut(undefined);
    expect(base.map((r) => r.title)).toEqual(['第一条', '第二条', '第三条']);
    expect(await cut(null)).toEqual(base);
    expect(await cut(800)).toEqual(base);
  });

  it('cuts a long clause between paragraphs; the pieces keep its prefix, section and hash', async () => {
    const base = await cut(null);
    const rows = await cut(300);
    expect(rows.map((r) => r.title)).toEqual(['第一条', '第一条', '第一条', '第二条', '第三条']);
    expect(rows.map((r) => r.seq)).toEqual([1, 2, 3, 4, 5]);
    const pieces = rows.slice(0, 3);
    for (const r of pieces) {
      expect(r).toMatchObject({ clause_hash: base[0].clause_hash, section_key: base[0].section_key, path: base[0].path, kind: 'article' });
      expect(r.content.startsWith('【某单位｜某制度】第一章 总则 > 第一条\n')).toBe(true);
    }
    const text = (r: any) => r.content.slice(r.content.indexOf('\n') + 1);
    expect(pieces.map(text).join('\n\n')).toBe(LONG);
    expect(pieces.every((r) => text(r).endsWith('。') && text(r).length <= 300)).toBe(true);
  });

  it('leaves a clause with a table, and one under the limit, exactly as they were', async () => {
    const base = await cut(null);
    const rows = await cut(300);
    expect(base[1].content.length).toBeGreaterThan(500);
    const same = ({ seq: _, ...r }: any) => r;
    expect(rows.slice(3).map(same)).toEqual(base.slice(1).map(same));
  });

  it('never cuts inside a paragraph', async () => {
    const rows = await cut(200, '**第一条** ' + para('甲', 600));
    expect(rows).toHaveLength(1);
  });

  it('keeps the hashes of the standard cut for a clause over 800', async () => {
    const body = ['**第一条** 总述。', ...['甲', '乙', '丙', '丁', '戊', '己'].map((c) => para(c, 200))].join('\n');
    const hashes = (rows: any[]) => [...new Set(rows.map((r) => r.clause_hash))];
    const base = await cut(null, body);
    const rows = await cut(300, body);
    expect(base).toHaveLength(2);
    expect(rows.length).toBeGreaterThan(2);
    expect(hashes(rows)).toEqual(hashes(base));
  });

  it('cuts an attachment by the same limit', async () => {
    const att = { policy: 'p1', label: '附件1', title: '细则', sort_no: 1, body_md: LONG };
    const rows = await cut(300, '**第一条** 短条。', [att]);
    expect(rows.filter((r) => r.origin === 'attachment')).toHaveLength(3);
  });

  it('recuts when only 检索分段 changes, cleared included', async () => {
    for (const value of [300, null]) {
      const { ctx, writes } = fakeCtx({ id: 'p1', title: '某制度', status: 'published', owning_unit: 'u1', body_md: DOC, clause_max_chars: value }, []);
      Object.assign(ctx, { event: 'afterUpdate', input: { clause_max_chars: value } });
      await run(ctx);
      expect(writes.inserted).toHaveLength(value ? 5 : 3);
    }
  });

  it('recuts by it when an attachment changes', async () => {
    const { ctx, writes } = fakeCtx({ id: 'p1', title: '某制度', status: 'published', owning_unit: 'u1', body_md: DOC, clause_max_chars: 300 }, []);
    Object.assign(ctx, { object: 'brightrule_policy_attachment', event: 'afterUpdate', result: { id: 'a1', policy: 'p1' } });
    await run(ctx);
    expect(writes.inserted).toHaveLength(5);
  });
});

describe('English policies (Article N)', () => {
  const cut = async (body_md: string, more: Record<string, unknown> = {}) => {
    const { ctx, writes } = fakeCtx({ id: 'p1', title: 'Travel Policy', status: 'published', owning_unit: 'u1', body_md, ...more }, []);
    await run(ctx);
    return writes.inserted;
  };
  const paths = async (lines: string[]) => (await cut(lines.join('\n'))).map((r) => r.path);
  const text = (r: any) => r.content.slice(r.content.indexOf('\n') + 1);

  it('cuts a body written by assembleBody into one clause per article', async () => {
    const { markdown, articleIndex } = assembleBody('Travel Policy', [
      { no: 'Article 1', title: 'Purpose', text: 'This policy sets out the rules for business travel.' },
      { no: 'Article 2', title: 'e-Tickets', text: 'Tickets are booked online.', chapter: 'Chapter 2 Travel' },
      { no: 'Article 3', title: '24-hour notice', text: 'See Article 2.\n\n| City | Cap |\n|---|---|\n| London | USD 250 |', chapter: 'Chapter 2 Travel' },
    ]);
    const rows = await cut(markdown);
    expect(rows.map((r) => r.title)).toEqual(['Article 1', 'Article 2', 'Article 3']);
    expect(rows.map((r) => r.path)).toEqual(['Travel Policy > Article 1', 'Travel Policy > Chapter 2 Travel > Article 2', 'Travel Policy > Chapter 2 Travel > Article 3']);
    expect(rows.every((r) => r.kind === 'article')).toBe(true);
    const chars = Array.from(markdown);
    expect(rows.map(text)).toEqual(articleIndex.map(({ redacted: [from, to] }) => chars.slice(from, to).join('')));
    expect(rows[2].section_key).toBe('p1||Travel Policy > Chapter 2 Travel');
  });

  it('cuts an article over the maximum by paragraph, each piece keeping its article; 检索分段 cuts it finer', async () => {
    const para = (c: string) => `${c.repeat(299)}.`;
    const { markdown } = assembleBody('Travel Policy', [
      { no: 'Article 1', title: 'Hotel limits', text: ['a', 'b', 'c', 'd'].map(para).join('\n\n') },
      { no: 'Article 2', title: 'Claims', text: 'Claims are due within 30 days.' },
    ]);
    const rows = await cut(markdown);
    expect(rows.map((r) => r.title)).toEqual(['Article 1', 'Article 1', 'Article 2']);
    expect(rows.every((r) => text(r).length <= 800)).toBe(true);
    expect(rows[1].content.startsWith('【某单位｜Travel Policy】Travel Policy > Article 1\n')).toBe(true);
    expect((await cut(markdown, { clause_max_chars: 400 })).map((r) => r.title)).toEqual(['Article 1', 'Article 1', 'Article 1', 'Article 1', 'Article 2']);
  });

  it('reads an English title and chapter longer than 40 characters as headings, a sentence as text', async () => {
    const title = 'Information Security Policy of Example Singapore';
    const chapter = 'Chapter 2 Passwords, devices and remote access';
    const { markdown } = assembleBody(title, [
      { no: 'Article 1', title: 'Scope', text: 'This policy applies to all employees.' },
      { no: 'Article 2', title: 'Passwords', text: '## A password is at least 12 characters long.', chapter },
    ]);
    const rows = await cut(markdown);
    expect(rows.map((r) => r.path)).toEqual([`${title} > Article 1`, `${title} > ${chapter} > Article 2`]);
    expect(text(rows[0])).not.toContain('Chapter 2');
    expect(text(rows[1])).toContain('A password is at least 12 characters long.');
  });

  it.each([
    ['plain', 'Article 5 Hotel limits', 'Article 5'],
    ['alone on its line', 'Article 5', 'Article 5'],
    ['a stop', 'Article 5. Employees book online.', 'Article 5'],
    ['a colon', 'Article 5: hotel limits', 'Article 5'],
    ['a dash', 'Article 5 – Hotel limits', 'Article 5'],
    ['a bracketed heading', 'Article 5 (Hotel limits)', 'Article 5'],
    ['bold with its heading', '**Article 5 Hotel limits**', 'Article 5'],
    ['bold with a stop inside', '**Article 5.** employees book online.', 'Article 5'],
    ['bold, then a colon', '**Article 5**: hotel limits', 'Article 5'],
    ['capitals', 'ARTICLE 5 HOTEL LIMITS', 'ARTICLE 5'],
    ['an inserted number', '**Article 5A** Hotel limits', 'Article 5A'],
    ['a Chinese heading', '**Article 5** 酒店标准', 'Article 5'],
  ])('opens a clause at a marker: %s', async (_name, line, article) => {
    // No blank line between: a body typed by hand often has none.
    expect(await paths(['# Travel Policy', '**Article 4** Flights', 'Economy class', line, 'The cap is USD 250.'])).toEqual(['Travel Policy > Article 4', `Travel Policy > ${article}`]);
  });

  it('opens a clause at an article written as a heading, however long, and keeps a long one whole up to its numbers', async () => {
    const long = 'Article 2 Hotels, meals and other costs while travelling on business';
    const rows = await cut(['# Travel Policy', '## Article 1 Purpose', 'The rules for travel.', `## ${long}`, `1. ${'x'.repeat(300)}`, `2. ${'y'.repeat(300)}`, '3. Anything else.'].join('\n'));
    expect(rows.map((r) => [r.path, r.kind])).toEqual([['Travel Policy > Article 1', 'article'], ['Travel Policy > Article 2', 'article']]);
    expect(text(rows[1]).startsWith(`${long}\n1. x`)).toBe(true);
  });

  it.each([
    ['of', 'Hotel costs above the cap are handled under', 'Article 5 of this policy.'],
    ['a verb', 'The cap is USD 250.', 'Article 5 applies to employees who travel abroad.'],
    ['a bold reference', 'The cap is USD 250. Exceptions are set out in', '**Article 5** of this policy.'],
    ['the end of a sentence', 'Exceptions are handled as described in', 'Article 5. The manager decides.'],
    ['the end of a paragraph', 'Exceptions are handled as described in', 'Article 5'],
    ['a name in capitals', 'Personal data is processed in accordance with', 'Article 6 GDPR and national law.'],
    ['a second reference', 'Exceptions are set out in Article 4,', 'Article 5 and the annex.'],
    ['a paragraph number', 'The cap is USD 250.', 'Article 5(2) lists the exceptions.'],
    ['a spaced paragraph number', 'The cap is USD 250.', 'Article 5 (2) lists the exceptions.'],
    ['a sub-number', 'The cap is USD 250.', 'Article 5.2 lists the exceptions.'],
    ['a range', 'The cap is USD 250.', 'Article 5-7 list the exceptions.'],
    ['a comma', 'The cap is USD 250.', 'Article 5, paragraph 2, lists the exceptions.'],
    ['a possessive', 'The cap is USD 250.', "Article 5's cap applies."],
    ['a plural', 'The cap is USD 250.', 'Articles 5 and 6 list the exceptions.'],
  ])('does not open a clause at a reference in running text: %s', async (_name, before, line) => {
    const rows = await cut(['# Travel Policy', '', '**Article 1** Hotels', '', before, line, '', '**Article 2** Meals', '', 'USD 60 a day.'].join('\n'));
    expect(rows.map((r) => r.title)).toEqual(['Article 1', 'Article 2']);
    expect(rows[0].content).toContain(`${before}\n${line}`);
  });

  it('leaves a body with 第X条 articles to them, whatever English it quotes', async () => {
    const body = ['# 某制度', '**第一条** 依据下列条款制定：', '', 'Article 5 Hotel limits', '', '**第二条** 自发布之日起施行。'].join('\n');
    expect((await cut(body)).map((r) => r.title)).toEqual(['第一条', '第二条']);
  });

  it('cuts an English attachment by article', async () => {
    const att = { policy: 'p1', label: 'Appendix 1', title: 'Rates', sort_no: 1, body_md: '**Article 1** Rates\n\nLow.\n\n**Article 2** Cities\n\nLondon.' };
    const { ctx, writes } = fakeCtx({ id: 'p1', title: 'Travel Policy', status: 'published', owning_unit: 'u1', body_md: null }, [att]);
    await run(ctx);
    expect(writes.inserted.map((r) => [r.attachment_label, r.title])).toEqual([['Appendix 1', 'Article 1'], ['Appendix 1', 'Article 2']]);
  });
});
