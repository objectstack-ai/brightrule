import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootStack, type VerifyStack } from '@objectstack/verify';
import config from '../../data/__tests__/test-config';
import { POLICY_DIAGNOSE_CAPABILITY } from '../capabilities.js';
import { DIAGNOSE_PENDING_MESSAGE } from '../../actions/diagnose-policy.action.js';
import { reconcilePolicyUnitRules } from '../../../scripts/sharing/policy-unit-sharing.mjs';
import { grantPolicyAdmin, requestAs } from '../../../scripts/sharing/__tests__/operator.js';

type Row = Record<string, unknown>;

const SUGGESTION = 'brightrule_policy_suggestion';
const DIAGNOSE = 'brightrule_policy_diagnose';

// The two permission sets on the REAL engine (booted from source, in-memory
// database, the sample seed), brightrule#48: an employee holds only the
// default 问询人 set; a policy administrator is an employee who was also
// assigned 制度管理员 — not the platform's dev admin.
describe('制度管理员 and 问询人 on the engine', () => {
  let stack: VerifyStack;
  let devAdmin: string;
  let employee: string;
  let officer: string;
  let policy: Row;

  beforeAll(async () => {
    stack = await bootStack(config);
    devAdmin = await stack.signIn();
    employee = await stack.signUp('employee@example.com');
    officer = await stack.signUp('officer@example.com');
    const grant = await stack.apiAs(devAdmin, 'POST', '/data/sys_user_permission_set', {
      user_id: (await stack.contextFor(officer)).userId,
      permission_set: 'brightrule_policy_admin',
    });
    expect(grant.status).toBe(201);
    [policy] = (await stack.rows('brightrule_policy', { title: '差旅费报销管理办法' })) as Row[];
    // Policies are private and shared by owning unit (brightrule#74): the
    // employee works in the group, whose policies the unit rules open to them.
    const [group] = (await stack.rows('sys_business_unit', { code: 'DEMO-GROUP' })) as Row[];
    const member = await stack.apiAs(devAdmin, 'POST', '/data/sys_business_unit_member', {
      business_unit_id: group.id,
      user_id: (await stack.contextFor(employee)).userId,
    });
    expect(member.status).toBe(201);
    await grantPolicyAdmin(stack, devAdmin);
    await reconcilePolicyUnitRules(requestAs(stack, devAdmin));
  });

  afterAll(async () => {
    await stack?.stop();
  });

  const json = async (r: Response) => (await r.json()) as Row;

  it('binds 问询人 to every employee, and 制度诊断 only to the administrator', async () => {
    const emp = await stack.contextFor(employee);
    const off = await stack.contextFor(officer);
    expect(emp.permissions).toContain('brightrule_inquirer');
    expect(emp.permissions).not.toContain('brightrule_policy_admin');
    expect(emp.systemPermissions ?? []).not.toContain(POLICY_DIAGNOSE_CAPABILITY);
    expect(off.permissions).toEqual(expect.arrayContaining(['brightrule_inquirer', 'brightrule_policy_admin']));
    expect(off.systemPermissions).toContain(POLICY_DIAGNOSE_CAPABILITY);
  });

  it('lets an employee read policies and attachments', async () => {
    await stack.seed('brightrule_policy_attachment', [{ title: '住宿标准表', label: '附件1', sort_no: 1, policy: policy.id }]);
    expect((await stack.apiAs(employee, 'GET', '/data/brightrule_policy')).status).toBe(200);
    expect((await stack.rows('brightrule_policy', { id: policy.id }, { as: employee })).length).toBe(1);
    expect((await stack.rows('brightrule_policy_attachment', { policy: policy.id }, { as: employee })).length).toBe(1);
  });

  it('keeps 制度意见 from an employee: no read, no write', async () => {
    const payload = { policy: policy.id, article: '第十一条', finding: '没写打车费是否含机场往返。', suggestion: '写明是否包含。' };
    expect((await stack.apiAs(employee, 'GET', `/data/${SUGGESTION}`)).status).toBe(403);
    expect((await stack.apiAs(employee, 'POST', `/data/${SUGGESTION}`, payload)).status).toBe(403);

    const res = await stack.apiAs(officer, 'POST', `/data/${SUGGESTION}`, payload);
    expect(res.status).toBe(201);
    const id = String((await json(res)).id);
    expect((await stack.apiAs(employee, 'GET', `/data/${SUGGESTION}/${id}`)).status).toBe(403);
    expect((await stack.apiAs(employee, 'PATCH', `/data/${SUGGESTION}/${id}`, { finding: '改写' })).status).toBe(403);
    const [stored] = (await stack.rows(SUGGESTION, { id })) as Row[];
    expect(stored).toMatchObject({ ...payload, status: 'open', source: 'employee' });
    expect(stored.category ?? null).toBeNull();
    expect(String(stored.suggestion_no)).toMatch(/^YJ-\d{5}$/);

    // 大类 follows 类别, whatever the administrator sends.
    await stack.hooks.run(SUGGESTION, 'update', { id, category: 'not_found', category_group: 'defect', severity: 'low' }, { as: officer });
    const [classified] = (await stack.rows(SUGGESTION, { id })) as Row[];
    expect(classified).toMatchObject({ category: 'not_found', category_group: 'unmatched', severity: 'low', status: 'open' });
  });

  it('keeps a 制度意见 when its policy is deleted', async () => {
    const [draft] = (await stack.seed('brightrule_policy', [{ title: '临时制度', status: 'draft' }])) as Row[];
    const created = (await stack.hooks.run(
      SUGGESTION,
      'insert',
      { policy: draft.id, finding: '临时制度的意见。' },
      { as: officer },
    )) as Row;
    await stack.hooks.run('brightrule_policy', 'delete', { id: draft.id }, { as: officer });
    const [kept] = (await stack.rows(SUGGESTION, { id: created.id })) as Row[];
    expect(kept).toBeTruthy();
    expect(kept.policy ?? null).toBeNull();
  });

  it('refuses the AI diagnosis to an employee with 403, and answers the administrator', async () => {
    await expect(
      stack.actions.run('brightrule_policy', DIAGNOSE, { as: employee, recordId: String(policy.id) }),
    ).rejects.toMatchObject({ code: 'PERMISSION_DENIED', status: 403 });
    const out = (await stack.actions.run('brightrule_policy', DIAGNOSE, { as: officer, recordId: String(policy.id) })) as Row;
    expect(out).toMatchObject({ ok: true, message: DIAGNOSE_PENDING_MESSAGE });

    // Over ticked rows: the same gate, and never counted as a success.
    const selected = (as: string) =>
      stack.actions.run('brightrule_policy', `${DIAGNOSE}_selected`, { as, recordId: String(policy.id) });
    await expect(selected(employee)).rejects.toMatchObject({ code: 'PERMISSION_DENIED', status: 403 });
    await expect(selected(officer)).rejects.toThrow(DIAGNOSE_PENDING_MESSAGE);
  });

  it('writes nothing when the administrator runs the diagnosis', async () => {
    const before = ((await stack.rows(SUGGESTION, {})) as Row[]).length;
    const writes = await stack.observeWrites(() =>
      stack.actions.run('brightrule_policy', DIAGNOSE, { as: officer, recordId: String(policy.id) }),
    );
    expect(writes.filter((w) => w.object.startsWith('brightrule_'))).toEqual([]);
    expect(((await stack.rows(SUGGESTION, {})) as Row[]).length).toBe(before);
  });

  it('closes an opinion with 采纳 / 忽略 for the administrator only', async () => {
    const offId = (await stack.contextFor(officer)).userId;
    const make = async (finding: string) =>
      (await stack.hooks.run(
        SUGGESTION,
        'insert',
        { policy: policy.id, category: 'ambiguity', finding },
        { as: officer },
      )) as Row;
    const a = await make('采纳用的意见。');
    const b = await make('忽略用的意见。');

    await expect(
      stack.actions.run(SUGGESTION, 'brightrule_suggestion_accept', { as: employee, recordId: String(a.id) }),
    ).rejects.toMatchObject({ status: 403 });

    await stack.actions.run(SUGGESTION, 'brightrule_suggestion_accept', {
      as: officer,
      recordId: String(a.id),
      params: { resolution: '下次修订时补上。' },
    });
    await stack.actions.run(SUGGESTION, 'brightrule_suggestion_ignore', {
      as: officer,
      recordId: String(b.id),
      params: { resolution: '误报：第五条已有规定。' },
    });
    const [accepted] = (await stack.rows(SUGGESTION, { id: a.id })) as Row[];
    const [ignored] = (await stack.rows(SUGGESTION, { id: b.id })) as Row[];
    expect(accepted).toMatchObject({ status: 'accepted', assignee: offId, resolution: '下次修订时补上。' });
    expect(ignored).toMatchObject({ status: 'rejected', assignee: offId, resolution: '误报：第五条已有规定。' });
  });

  it('closes an opinion as 重复 of another one, never of itself', async () => {
    const offId = (await stack.contextFor(officer)).userId;
    const make = async (finding: string) =>
      (await stack.hooks.run(SUGGESTION, 'insert', { policy: policy.id, finding }, { as: officer })) as Row;
    const kept = await make('时限跨度过大。');
    const again = await make('同一个问题，又提了一次。');
    const run = (as: string, duplicate_of: unknown) =>
      stack.actions.run(SUGGESTION, 'brightrule_suggestion_duplicate', {
        as,
        recordId: String(again.id),
        params: { duplicate_of },
      });

    await expect(run(employee, kept.id)).rejects.toMatchObject({ status: 403 });
    await expect(run(officer, again.id)).rejects.toThrow('不能选本条意见自己');
    // 重复 without saying of which opinion is refused on a plain save too.
    const bare = await stack.apiAs(officer, 'PATCH', `/data/${SUGGESTION}/${again.id}`, { status: 'duplicate' });
    expect(bare.status).toBe(400);

    await run(officer, kept.id);
    const [stored] = (await stack.rows(SUGGESTION, { id: again.id })) as Row[];
    expect(stored).toMatchObject({ status: 'duplicate', duplicate_of: kept.id, assignee: offId });
  });

  it('fills in what the create form of a policy leaves out', async () => {
    const res = await stack.apiAs(officer, 'POST', '/data/brightrule_policy', { title: '门禁管理办法（试行）', category: 'admin' });
    expect(res.status).toBe(201);
    const [stored] = (await stack.rows('brightrule_policy', { id: (await json(res)).id })) as Row[];
    expect(stored).toMatchObject({ status: 'draft', issuance_type: 'issue', category_group: 'operations', display_name: '门禁管理办法（试行）' });
    expect(Boolean(stored.is_trial)).toBe(true);
  });

  it('keeps what the diagnosis import writes as an administrator', async () => {
    const written = { source: 'ai_diagnosis', batch_id: 'ZD-TEST', diagnosed_at: '2026-12-06T00:00:00.000Z', run_info: { model: 'x' }, triage: { by: 'ai' } };
    const res = await stack.apiAs(officer, 'POST', `/data/${SUGGESTION}`, {
      policy: policy.id,
      finding: '导入的意见。',
      category: 'outdated',
      ...written,
    });
    expect(res.status).toBe(201);
    const [stored] = (await stack.rows(SUGGESTION, { id: (await json(res)).id })) as Row[];
    expect(stored).toMatchObject({ ...written, category_group: 'defect', status: 'open' });
  });

  it('lets the administrator list, create and edit opinions', async () => {
    const list = await stack.apiAs(officer, 'GET', `/data/${SUGGESTION}`);
    expect(list.status).toBe(200);
    expect(((await json(list)).records as Row[]).length).toBeGreaterThanOrEqual(2);

    const created = (await stack.hooks.run(
      SUGGESTION,
      'insert',
      { policy: policy.id, category: 'missing_clause', severity: 'high', finding: '未规定境外出差的标准。' },
      { as: officer },
    )) as Row;
    expect(created).toMatchObject({ status: 'open', source: 'employee', category_group: 'defect' });
    expect(String(created.suggestion_no)).toMatch(/^YJ-\d{5}$/);
    await stack.hooks.run(SUGGESTION, 'update', { id: created.id, status: 'accepted' }, { as: officer });
    const [stored] = (await stack.rows(SUGGESTION, { id: created.id })) as Row[];
    expect(stored.status).toBe('accepted');
  });

  it('serves 制度维护 (with 制度意见) to the policy office only', async () => {
    const entries = async (token: string) => {
      const app = (await json(await stack.apiAs(token, 'GET', '/meta/app/brightrule_main_app'))).item as Row;
      const ids: string[] = [];
      const walk = (items: unknown) => {
        for (const e of (items as Row[]) ?? []) {
          ids.push(String(e.id));
          walk(e.children);
        }
      };
      walk(app.navigation);
      return ids;
    };
    const office = await entries(officer);
    expect(office).toContain('brightrule_maintain_group');
    expect(office).toContain('brightrule_policy_suggestion_nav');
    const own = await entries(employee);
    expect(own).toEqual(['brightrule_home_nav', 'brightrule_policy_library_nav']);
  });

  it("refuses a policy that names itself as its 上级制度, and accepts another one", async () => {
    const [other] = (await stack.rows('brightrule_policy', { title: '考勤与休假管理制度' })) as Row[];
    await expect(
      stack.hooks.run('brightrule_policy', 'update', { id: policy.id, parent_policy: policy.id }, { as: officer }),
    ).rejects.toMatchObject({ code: 'POLICY_PARENT_SELF' });
    const res = await stack.apiAs(officer, 'PATCH', `/data/brightrule_policy/${policy.id}`, { parent_policy: policy.id });
    expect(res.status).toBe(400);
    expect(JSON.stringify(await json(res))).toContain('上级制度不能选本制度自己');

    await stack.hooks.run('brightrule_policy', 'update', { id: policy.id, parent_policy: other.id }, { as: officer });
    const [stored] = (await stack.rows('brightrule_policy', { id: policy.id })) as Row[];
    expect(stored.parent_policy && typeof stored.parent_policy === 'object' ? (stored.parent_policy as Row).id : stored.parent_policy).toBe(other.id);
  });
});
