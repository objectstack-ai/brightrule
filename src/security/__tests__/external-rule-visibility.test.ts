import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootStack, type VerifyStack } from '@objectstack/verify';
import config from '../../data/__tests__/test-config';
import {
  EXTERNAL_RULE_PREFIX,
  externalRuleNameFor,
  reconcileExternalRuleRules,
  reconcilePolicyUnitRules,
} from '../../../scripts/sharing/policy-unit-sharing.mjs';
import { grantPolicyAdmin } from '../../../scripts/sharing/__tests__/operator.js';

type Row = Record<string, unknown>;

const POLICY = 'brightrule_policy';

// 外部法规的可见性 on the REAL engine (docs/external-regulations.md): a national,
// provincial or city rule is stored as a policy with that 制度层级 and no owning
// unit, so no per-unit rule opens it; the external-rule family of
// scripts/sharing/policy-unit-sharing.mjs opens it, read only, to every unit
// under a top unit of the tree.
describe('外部法规全员可读', () => {
  let stack: VerifyStack;
  let devAdmin: string;
  let officer: string;
  const emp = {} as Record<'G' | 'A' | 'none', string>;
  let group: string;
  let rule: string;

  const asAdmin = (method: string, path: string, body?: unknown) => stack.apiAs(devAdmin, method, path, body);
  const sees = async (token: string, id: string) => (await stack.apiAs(token, 'GET', `/data/${POLICY}/${id}`)).status === 200;
  const externalRules = async () => {
    const listed = (await (await asAdmin('GET', `/sharing/rules?object=${POLICY}`)).json()) as { data: Row[] };
    return listed.data.filter((r) => String(r.name).startsWith(EXTERNAL_RULE_PREFIX));
  };
  const userId = async (token: string) => (await stack.contextFor(token)).userId as string;

  beforeAll(async () => {
    stack = await bootStack(config);
    devAdmin = await stack.signIn();
    const units = (await stack.rows('sys_business_unit')) as Row[];
    const byCode = (code: string) => String(units.find((u) => u.code === code)!.id);
    group = byCode('DEMO-GROUP');
    for (const [k, code] of [['G', 'DEMO-GROUP'], ['A', 'DEMO-A']] as const) {
      emp[k] = await stack.signUp(`ext-${k.toLowerCase()}@example.com`);
      const res = await asAdmin('POST', '/data/sys_business_unit_member', { business_unit_id: byCode(code), user_id: await userId(emp[k]) });
      expect(res.status, await res.text()).toBe(201);
    }
    emp.none = await stack.signUp('ext-none@example.com');
    officer = await stack.signUp('ext-officer@example.com');
    const grant = await asAdmin('POST', '/data/sys_user_permission_set', { user_id: await userId(officer), permission_set: 'brightrule_policy_admin' });
    expect(grant.status).toBe(201);

    const created = (await stack.hooks.run(
      POLICY,
      'insert',
      { title: '某某暂行规定', policy_level: 'national_rule', status: 'published', body_md: '**第一条** 为了规范某事，制定本规定。' },
      { as: officer },
    )) as Row;
    rule = String(created.id);
    // The per-unit family is in place, as after any import.
    await grantPolicyAdmin(stack, devAdmin);
    await reconcilePolicyUnitRules(asAdmin);
  });

  afterAll(async () => {
    await stack?.stop();
  });

  it('stores an external rule with no unit, never as a trial, and labels its clauses by level', async () => {
    const [row] = (await stack.rows(POLICY, { id: rule })) as Row[];
    expect(row.owning_unit ?? null).toBeNull();
    expect(row.is_trial).toBe(false);
    const clauses = (await stack.rows('brightrule_policy_clause', { policy: rule })) as Row[];
    expect(clauses).toHaveLength(1);
    expect(String(clauses[0].content).startsWith('【国家规定｜某某暂行规定】')).toBe(true);
  });

  it('is hidden from employees until the external rules exist', async () => {
    expect(await sees(emp.G, rule)).toBe(false);
    expect(await sees(emp.A, rule)).toBe(false);
    expect(await sees(officer, rule)).toBe(true);
  });

  it('opens every external level to each top unit and its subordinates, read only', async () => {
    const out = await reconcileExternalRuleRules(asAdmin);
    expect(out.created).toContain(externalRuleNameFor('national_rule', group));
    expect(out.created).toContain(externalRuleNameFor('provincial_rule', group));
    expect(out.created).toContain(externalRuleNameFor('municipal_rule', group));
    const national = (await externalRules()).find((r) => r.name === externalRuleNameFor('national_rule', group))!;
    expect(national).toMatchObject({
      object_name: POLICY,
      criteria: { policy_level: 'national_rule' },
      recipient_type: 'unit_and_subordinates',
      recipient_id: group,
      access_level: 'read',
      active: true,
    });
    expect(await sees(emp.G, rule)).toBe(true);
    expect(await sees(emp.A, rule)).toBe(true);
    expect(await sees(emp.none, rule)).toBe(false);
    // Read only: an employee cannot change it.
    const edit = await stack.apiAs(emp.A, 'PATCH', `/data/${POLICY}/${rule}`, { title: '改名' });
    expect(edit.status).not.toBe(200);
  });

  it('is idempotent, and the per-unit family leaves the external family alone', async () => {
    const again = await reconcileExternalRuleRules(asAdmin);
    expect([again.created, again.updated, again.removed]).toEqual([[], [], []]);
    const units = await reconcilePolicyUnitRules(asAdmin);
    expect(units.removed).toEqual([]);
    expect((await externalRules()).length).toBe(again.unchanged.length);
  });
});
