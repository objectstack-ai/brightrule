import { describe, it, expect, vi, afterEach } from 'vitest';
import { CLAUSE_SYNC_SOURCE, CLAUSE_SWEEP_SOURCE, PolicyClauseStaleHook } from '../policy-clause.hook.js';

const compile = (src: string) => new Function('ctx', `return (async (ctx) => {${src}})(ctx)`) as (ctx: unknown) => Promise<any>;
const run = compile(CLAUSE_SYNC_SOURCE);
const sweep = compile(CLAUSE_SWEEP_SOURCE);

type Row = Record<string, any>;

function fakeApi(policies: Row[], attachments: Row[], clauses: Row[] = []) {
  const writes = { inserted: [] as Row[], updated: [] as Row[], deleted: [] as string[], policyUpdates: [] as Row[] };
  let nextId = 1;
  const api = {
    object: (name: string) => ({
      find: async (q: any) => {
        if (name === 'brightrule_policy_clause') return clauses.filter((c) => c.policy === q.where.policy).sort((a, b) => a.seq - b.seq);
        if (name === 'brightrule_policy_attachment') return attachments.filter((a) => a.policy === q.where.policy);
        if (name === 'brightrule_policy') return policies.filter((p) => p.status === 'published' && p.clause_sync_state !== 'synced').slice(0, q.limit);
        return [];
      },
      findOne: async (q: any) => (name === 'brightrule_policy' ? policies.find((p) => p.id === q.where.id) ?? null : { id: 'u1', name: '某单位' }),
      insert: async (r: Row) => { writes.inserted.push(r); clauses.push({ ...r, id: `n${nextId++}` }); },
      update: async (r: Row) => {
        if (name === 'brightrule_policy') {
          writes.policyUpdates.push(r);
          Object.assign(policies.find((p) => p.id === r.id)!, r);
          return;
        }
        writes.updated.push(r);
        Object.assign(clauses.find((c) => c.id === r.id)!, r);
      },
      delete: async (q: any) => {
        writes.deleted.push(q.where.id);
        clauses.splice(clauses.findIndex((c) => c.id === q.where.id), 1);
      },
    }),
  };
  return { api, writes, clauses };
}

function fakeCtx(policy: Row, attachments: Row[], clauses: Row[] = []) {
  const { api, writes } = fakeApi([policy], attachments, clauses);
  return { ctx: { object: 'brightrule_policy', event: 'afterInsert', result: { id: policy.id }, input: {}, api }, writes };
}

const BODY = ['# 某制度', '## 第一章 总则', '**第一条** 为规范管理，制定本办法。', '**第二条** 标准见下表。', '', '| 类别 | 标准 |', '|---|---|', '| 甲 | 100 |', '', '注：甲类指某类情形。', '## 第二章 附则', '**第三条** 本办法自发布之日起施行。'].join('\n');
const published = (extra: Row = {}) => ({ id: 'p1', title: '某制度', status: 'published', owning_unit: 'u1', body_md: BODY, clause_sync_state: 'pending', ...extra });

/** The clauses a first cut of `policy` writes, as stored rows. */
async function cutOnce(policy: Row) {
  const { ctx, writes } = fakeCtx({ ...policy }, []);
  await run(ctx);
  return writes.inserted.map((r, i) => ({ ...r, id: `c${i + 1}` }));
}

afterEach(() => vi.restoreAllMocks());

describe('制度条款同步', () => {
  it('cuts one clause per article, keeps a table and its note with its article, prefixes unit and policy', async () => {
    const { ctx, writes } = fakeCtx(published(), []);
    await run(ctx);
    expect(writes.inserted.map((r) => r.title)).toEqual(['第一条', '第二条', '第三条']);
    const second = writes.inserted[1].content as string;
    expect(second.startsWith('【某单位｜某制度】某制度 > 第一章 总则 > 第二条')).toBe(true);
    expect(second).toContain('| 甲 | 100 |');
    expect(second).toContain('注：甲类指某类情形。');
    expect(writes.policyUpdates).toEqual([{ id: 'p1', clause_sync_state: 'synced' }]);
  });

  it('splits an attachment at a table whose first cell names another attachment', async () => {
    const att = { policy: 'p1', label: '附件1', title: '甲表', sort_no: 1, body_md: ['# 附件1：甲表', '| 项目 | 内容 |', '|---|---|', '| 名称 | 某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某 |', '', '| # 附件2<br>乙表 |  |', '|---|---|', '| 申报单位 | 某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某某 |'].join('\n') };
    const { ctx, writes } = fakeCtx(published(), [att]);
    await run(ctx);
    const labels = writes.inserted.filter((r) => r.origin === 'attachment').map((r) => r.attachment_label);
    expect(labels).toContain('附件1');
    expect(labels).toContain('附件2');
  });

  it('writes nothing for clauses that already match', async () => {
    const stored = await cutOnce(published());
    const { ctx, writes } = fakeCtx(published({ clause_sync_state: 'synced' }), [], stored);
    await run(ctx);
    expect(writes.inserted).toHaveLength(0);
    expect(writes.updated).toHaveLength(0);
    expect(writes.deleted).toHaveLength(0);
    expect(writes.policyUpdates).toHaveLength(0);
  });

  it('updates only the changed clause, and deletes a duplicate and the leftover tail one row at a time', async () => {
    const stored = await cutOnce(published());
    const edited = published({ body_md: BODY.replace('自发布之日起施行', '自 2026 年 1 月 1 日起施行') });
    const dup = { ...stored[0], id: 'dup' };
    const tail = { ...stored[2], id: 'tail', seq: 4 };
    const { ctx, writes } = fakeCtx(edited, [], [...stored, dup, tail]);
    await run(ctx);
    expect(writes.updated.map((r) => r.id)).toEqual(['c3']);
    expect(writes.inserted).toHaveLength(0);
    expect(writes.deleted.sort()).toEqual(['dup', 'tail']);
  });

  it('stops at its budget, leaves the policy 待同步, and the next cut resumes where it stopped', async () => {
    let now = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => (now += 9_000));
    const { api, writes, clauses } = fakeApi([published()], []);
    const ctx = { object: 'brightrule_policy', event: 'afterInsert', result: { id: 'p1' }, input: {}, api };
    await run(ctx);
    expect(writes.inserted.length).toBeGreaterThan(0);
    expect(writes.inserted.length).toBeLessThan(3);
    // Already 待同步: left as it is, no write.
    expect(writes.policyUpdates).toHaveLength(0);

    vi.restoreAllMocks();
    const first = writes.inserted.length;
    await run(ctx);
    expect(writes.inserted.length).toBe(3);
    expect(writes.inserted.slice(first).map((r) => r.seq)).toEqual([first + 1, 3].slice(0, 3 - first));
    expect(clauses.map((c) => c.seq).sort()).toEqual([1, 2, 3]);
    expect(writes.policyUpdates.at(-1)).toEqual({ id: 'p1', clause_sync_state: 'synced' });
  });

  it('clears the clauses of a policy that is not published', async () => {
    const { ctx, writes } = fakeCtx(published({ status: 'draft' }), [], [{ id: 'c1', seq: 1, policy: 'p1' }]);
    await run(ctx);
    expect(writes.inserted).toHaveLength(0);
    expect(writes.deleted).toEqual(['c1']);
  });

  it('ignores an update that changes none of body, title, unit or status', async () => {
    const { ctx, writes } = fakeCtx(published(), []);
    await run({ ...ctx, event: 'afterUpdate', input: { clause_sync_state: 'synced' } });
    expect(writes.inserted).toHaveLength(0);
    expect(writes.policyUpdates).toHaveLength(0);
  });
});

describe('制度条款同步任务', () => {
  it('cuts every policy that is not 已同步 and marks it 已同步', async () => {
    const policies = [published(), published({ id: 'p2', clause_sync_state: undefined }), published({ id: 'p3', clause_sync_state: 'synced' })];
    const { api, writes } = fakeApi(policies, []);
    const result = await sweep({ api });
    expect(result).toMatchObject({ checked: 2, finished: 2 });
    expect(new Set(writes.inserted.map((r) => r.policy))).toEqual(new Set(['p1', 'p2']));
    expect(policies.map((p) => p.clause_sync_state)).toEqual(['synced', 'synced', 'synced']);
  });
});

describe('条款待同步标记', () => {
  const handler = (PolicyClauseStaleHook as any).handler as (ctx: unknown) => Promise<void>;

  it('marks a policy 待同步 when its body changes', async () => {
    const input: Row = { body_md: '新正文' };
    await handler({ input });
    expect(input.clause_sync_state).toBe('pending');
  });

  it('leaves the state alone for any other change', async () => {
    const input: Row = { summary: '新摘要' };
    await handler({ input });
    expect(input.clause_sync_state).toBeUndefined();
  });
});
