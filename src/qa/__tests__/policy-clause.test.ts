import { describe, it, expect } from 'vitest';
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
