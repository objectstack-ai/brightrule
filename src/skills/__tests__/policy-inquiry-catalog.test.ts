import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootStack, type VerifyStack } from '@objectstack/verify';
import config from '../../data/__tests__/test-config';
import { PolicyInquirySkill } from '../policy-inquiry.skill.js';
import { reconcilePolicyUnitRules } from '../../../scripts/sharing/policy-unit-sharing.mjs';
import { grantPolicyAdmin, requestAs } from '../../../scripts/sharing/__tests__/operator.js';

type Row = Record<string, unknown>;

const instructions = (PolicyInquirySkill as { instructions?: string }).instructions ?? '';

// brightrule#71 — a question that names no policy narrows the catalog to the
// asker's unit chain (the platform states it, cloud#5099) before choosing,
// instead of paging through every policy.
describe('the policy-inquiry skill, on reading the catalog', () => {
  it("narrows by the asker's unit chain only, so external rules (no owning unit) stay out of the catalog", () => {
    expect(instructions).toContain('主单位链');
    expect(instructions).toContain('"owning_unit": { "$in": [链上全部 id] }');
    expect(instructions).not.toContain('"owning_unit": { "$null": true }');
    // Without a unit chain nothing is narrowed by unit.
    expect(instructions).toContain('没有单位链（未分配单位、系统提示里没有提问人）时不加单位条件');
  });

  it('reads pages of 200 and no longer pages to the end', () => {
    expect(instructions).toContain('limit 200');
    expect(instructions).not.toContain('翻页直到读完');
    expect(instructions).not.toContain('每页最多 50 条');
  });

  it('still asks for published policies on every catalog query (brightrule#70 relies on it too)', () => {
    expect(instructions).toContain('每次都带 status = "published"');
  });

  it('leaves out the catalog fields an answer does not use', () => {
    const fieldsLine = instructions.split('\n').find((l) => l.includes('读目录时只取字段'));
    expect(fieldsLine).toBeTruthy();
    for (const kept of ['id', 'display_name', 'title', 'doc_no', 'category', 'policy_level', 'owning_unit', 'summary']) {
      expect(fieldsLine).toContain(kept);
    }
    for (const dropped of ['issuing_unit', 'department', 'effective_date']) {
      expect(fieldsLine).not.toContain(dropped);
    }
  });
});

// The data tools hand each row a finished markdown link in `__link`
// (cloud `record-links.ts`); a row without one (an MCP client) has no link to
// copy, and a template around it came out as a literal 「(__link)」.
describe('the policy-inquiry skill, on citing a policy', () => {
  it('copies __link as the whole link, and falls back to display_name without one', () => {
    expect(instructions).not.toContain('(__link)');
    expect(instructions).toContain('它已是完整的 Markdown 链接');
    expect(instructions).toContain('结果里没有 __link 时只写 display_name');
  });
});

// The filter the skill teaches, run on the REAL engine (booted from source,
// in-memory database, the sample seed) as an employee: the shape compiles, and
// a 示例甲公司 employee's catalog holds the group's and 甲's policies, never
// 示例乙公司's. Policies are private and shared by owning unit (brightrule#74),
// so the employee is placed in 甲 and the unit rules are reconciled. The
// filter asks for the unit chain only; a record with no owning unit (an
// external rule, docs/external-regulations.md) is never in the catalog.
describe("the skill's unit-chain filter on the engine", () => {
  let stack: VerifyStack;
  let employee: string;
  let chainOfA: string[];

  beforeAll(async () => {
    stack = await bootStack(config);
    const admin = await stack.signIn();
    const units = (await stack.rows('sys_business_unit', {}, { as: admin })) as Row[];
    const id = (code: string) => String(units.find((u) => u.code === code)?.id);
    chainOfA = [id('DEMO-A'), id('DEMO-GROUP')];
    await stack.hooks.run(
      'brightrule_policy',
      'insert',
      { title: '示例无单位合同用印细则', status: 'published', summary: '合同用印的申请与登记。' },
      { as: admin },
    );
    employee = await stack.signUp('catalog-reader@example.com');
    const member = await stack.apiAs(admin, 'POST', '/data/sys_business_unit_member', {
      business_unit_id: id('DEMO-A'),
      user_id: (await stack.contextFor(employee)).userId,
    });
    expect(member.status).toBe(201);
    await grantPolicyAdmin(stack, admin);
    await reconcilePolicyUnitRules(requestAs(stack, admin));
  });

  afterAll(async () => {
    await stack?.stop();
  });

  const catalog = async (keyword: string) => {
    const where = {
      status: 'published',
      $and: [
        { owning_unit: { $in: chainOfA } },
        { $or: [{ title: { $contains: keyword } }, { summary: { $contains: keyword } }] },
      ],
    };
    const rows = (await stack.rows('brightrule_policy', where, { as: employee })) as Row[];
    return rows.map((r) => String(r.title)).sort();
  };

  it("finds the group's policy and the asker's company's own, never one with no owning unit", async () => {
    expect(await catalog('合同')).toEqual(['关于转发《合同管理办法》的通知', '合同管理办法'].sort());
  });

  it('leaves out a sibling company\'s policy on the same matter', async () => {
    expect(await catalog('信息安全')).toEqual(['信息安全管理规定']);
    expect(await catalog('档案')).toEqual([]);
  });
});
