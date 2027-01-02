import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootStack, type VerifyStack } from '@objectstack/verify';
import config from '../../data/__tests__/test-config';
import { reconcilePolicyUnitRules } from '../../../scripts/sharing/policy-unit-sharing.mjs';
import { grantPolicyAdmin, requestAs } from '../../../scripts/sharing/__tests__/operator.js';

type Row = Record<string, unknown>;

const POLICY = 'brightrule_policy';
const FIELD = 'clause_max_chars';

// 检索分段 (docs/policy-clause-split.md) on the REAL engine: a policy
// administrator sets it over the API and the policy's clauses are recut; an
// employee neither writes nor reads it.
describe('检索分段 over the API', () => {
  let stack: VerifyStack;
  let devAdmin: string;
  let employee: string;
  let officer: string;
  let id: string;

  beforeAll(async () => {
    stack = await bootStack(config);
    devAdmin = await stack.signIn();
    employee = await stack.signUp('split-reader@example.com');
    officer = await stack.signUp('split-office@example.com');
    const userId = async (token: string) => (await stack.contextFor(token)).userId;
    const [group] = (await stack.rows('sys_business_unit', { code: 'DEMO-GROUP' })) as Row[];
    expect((await stack.apiAs(devAdmin, 'POST', '/data/sys_user_permission_set', { user_id: await userId(officer), permission_set: 'brightrule_policy_admin' })).status).toBe(201);
    expect((await stack.apiAs(devAdmin, 'POST', '/data/sys_business_unit_member', { business_unit_id: group.id, user_id: await userId(employee) })).status).toBe(201);
    const body_md = ['**第一条** 总述。', ...['甲', '乙', '丙'].map((c) => c.repeat(199) + '。')].join('\n\n');
    const [policy] = (await stack.seed(POLICY, [{ title: '检索分段测试制度', status: 'published', owning_unit: group.id, body_md }])) as Row[];
    id = String(policy.id);
    // Only for the run: the tests below need the platform admin without 制度管理员.
    const revoke = await grantPolicyAdmin(stack, devAdmin);
    await reconcilePolicyUnitRules(requestAs(stack, devAdmin));
    await revoke();
  });

  afterAll(async () => {
    await stack?.stop();
  });

  const patch = (token: string, value: unknown) => stack.apiAs(token, 'PATCH', `/data/${POLICY}/${id}`, { [FIELD]: value });
  const stored = async () => ((await stack.rows(POLICY, { id })) as Row[])[0][FIELD] ?? null;
  const clauses = async () => (await stack.rows('brightrule_policy_clause', { policy: id })) as Row[];

  it('recuts the clauses when an administrator sets it, and puts them back when cleared', async () => {
    const [whole] = await clauses();
    expect(await clauses()).toHaveLength(1);

    expect((await patch(officer, 300)).status).toBe(200);
    expect(await stored()).toBe(300);
    const pieces = await clauses();
    expect(pieces).toHaveLength(3);
    expect(new Set(pieces.map((c) => c.clause_hash))).toEqual(new Set([whole.clause_hash]));

    expect((await patch(officer, null)).status).toBe(200);
    expect(await stored()).toBeNull();
    const back = await clauses();
    expect(back).toHaveLength(1);
    expect(back[0]).toMatchObject({ id: whole.id, content: whole.content, clause_hash: whole.clause_hash });
  });

  it('refuses a value outside 200 to 800', async () => {
    for (const value of [0, 199, 801]) expect((await patch(officer, value)).status).toBe(400);
    expect(await stored()).toBeNull();
  });

  it('refuses a platform administrator who does not hold 制度管理员', async () => {
    expect((await patch(devAdmin, 300)).status).toBe(403);
    expect(await stored()).toBeNull();
  });

  it('lets an employee neither write nor read it', async () => {
    expect((await patch(officer, 300)).status).toBe(200);
    expect((await patch(employee, 500)).status).toBe(403);
    expect(await stored()).toBe(300);

    const [seen] = (await stack.rows(POLICY, { id }, { as: employee })) as Row[];
    expect(seen.title).toBe('检索分段测试制度');
    expect(seen[FIELD] ?? null).toBeNull();
    const [office] = (await stack.rows(POLICY, { id }, { as: officer })) as Row[];
    expect(office[FIELD]).toBe(300);
  });
});
