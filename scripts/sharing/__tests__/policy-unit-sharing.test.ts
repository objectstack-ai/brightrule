import { execFile } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { definePermissionSet } from '@objectstack/spec/security';
import { bootStack, type VerifyStack } from '@objectstack/verify';
import config from '../../../src/data/__tests__/test-config';
import {
  EXTERNAL_RULE_PREFIX,
  RULE_PREFIX,
  desiredExternalRule,
  desiredRule,
  externalRuleNameFor,
  reconcileExternalRuleRules,
  reconcilePolicyUnitRules,
  ruleNameFor,
  seesEvery,
  type ApiRequest,
} from '../policy-unit-sharing.mjs';
import { grantPolicyAdmin, requestAs } from './operator.js';

type Row = Record<string, unknown>;

const SCRIPT = fileURLToPath(new URL('../policy-unit-sharing.mjs', import.meta.url));
const POLICY = 'brightrule_policy';
const UNIT = 'sys_business_unit';

// Two sets a deployment might define for itself, neither of them 制度管理员:
// they read every policy, by View All or by an organization-wide read depth.
const everyPolicy = (name: string, read: { viewAllRecords: true } | { readScope: 'org' }) =>
  definePermissionSet({
    name,
    label: name,
    objects: { [POLICY]: { allowRead: true, ...read } },
    rowLevelSecurity: [{ name: `${name}_rows`, object: POLICY, operation: 'select', using: 'true' }],
  });
const OWN_SETS = [everyPolicy('test_view_all', { viewAllRecords: true }), everyPolicy('test_org_depth', { readScope: 'org' })];

// The sharing script as an administrator runs it (brightrule#135): a real
// `node` process, started from a folder whose name has Chinese characters and
// a space, against the REAL engine behind a local HTTP port.
describe('the sharing script, run from the command line', () => {
  let stack: VerifyStack;
  let admin: string;
  let officer: string;
  let asAdmin: ApiRequest;
  let server: Server;
  let url: string;
  let temp: string;
  /** The script, copied to 「明规 源码」. */
  let script: string;
  let unitB: string;
  let policiesOfB: string[];

  const run = (file: string, ...args: string[]) =>
    new Promise<{ code: number; stdout: string; stderr: string }>((resolve) => {
      execFile(process.execPath, [file, ...args], { env: { ...process.env, OS_URL: url, OS_TOKEN: admin } }, (err, stdout, stderr) =>
        resolve({ code: err ? Number(err.code) : 0, stdout, stderr }),
      );
    });
  const ruleNames = async () => {
    const listed = (await (await asAdmin('GET', `/sharing/rules?object=${POLICY}`)).json()) as { data: Row[] };
    return listed.data.map((r) => String(r.name)).sort();
  };
  const setOnB = async (change: Row) => {
    for (const id of policiesOfB) await stack.hooks.run(POLICY, 'update', { id, ...change }, { as: officer });
  };

  beforeAll(async () => {
    stack = await bootStack({ ...config, permissions: [...(config.permissions ?? []), ...OWN_SETS] } as typeof config);
    admin = await stack.signIn();
    asAdmin = requestAs(stack, admin);
    officer = await stack.signUp('sharing-officer@example.com');
    const granted = await asAdmin('POST', '/data/sys_user_permission_set', {
      user_id: (await stack.contextFor(officer)).userId,
      permission_set: 'brightrule_policy_admin',
    });
    expect(granted.status).toBe(201);
    const units = (await stack.rows(UNIT)) as Row[];
    unitB = String(units.find((u) => u.code === 'DEMO-B')!.id);
    const idOf = (v: unknown) => (v && typeof v === 'object' ? String((v as Row).id) : String(v));
    policiesOfB = ((await stack.rows(POLICY)) as Row[]).filter((p) => idOf(p.owning_unit) === unitB).map((p) => String(p.id));
    expect(policiesOfB.length).toBeGreaterThan(0);

    server = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const answer = await stack.api(req.url!.replace(/^\/api\/v1/, ''), {
        method: req.method,
        headers: { 'Content-Type': 'application/json', Authorization: req.headers.authorization ?? '' },
        ...(chunks.length ? { body: Buffer.concat(chunks).toString('utf8') } : {}),
      });
      res.writeHead(answer.status, { 'content-type': 'application/json' });
      res.end(await answer.text());
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    temp = mkdtempSync(path.join(tmpdir(), 'sharing-'));
    mkdirSync(path.join(temp, '明规 源码'));
    script = path.join(temp, '明规 源码', 'policy-unit-sharing.mjs');
    copyFileSync(SCRIPT, script);
  });

  afterAll(async () => {
    await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
    if (temp) rmSync(temp, { recursive: true, force: true });
    await stack?.stop();
  });

  it('runs from a path with Chinese characters and a space', async () => {
    const revoke = await grantPolicyAdmin(stack, admin);
    const plan = await run(script, '--dry-run');
    expect(plan.code, plan.stderr).toBe(0);
    expect(plan.stdout).toContain(`[dry-run] create ${ruleNameFor(unitB)}`);
    expect(await ruleNames()).toEqual([]);

    const first = await run(script);
    expect(first.code, first.stderr).toBe(0);
    const names = await ruleNames();
    expect(names).toContain(ruleNameFor(unitB));
    expect(names.some((n) => n.startsWith(EXTERNAL_RULE_PREFIX))).toBe(true);
    await revoke();
  });

  it('runs through a symlink to the file', async () => {
    const link = path.join(temp, '链接.mjs');
    symlinkSync(script, link);
    const revoke = await grantPolicyAdmin(stack, admin);
    const out = await run(link);
    expect(out.code, out.stderr).toBe(0);
    const { units, external } = JSON.parse(out.stdout) as Record<'units' | 'external', Record<string, unknown[]>>;
    for (const family of [units, external]) expect([family.created, family.updated, family.removed]).toEqual([[], [], []]);
    await revoke();
  });

  it('stops before it writes anything when a platform administrator lacks 制度管理员', async () => {
    const before = await ruleNames();
    await setOnB({ status: 'revising' });
    for (const args of [['--dry-run'], []]) {
      const out = await run(script, ...args);
      expect(out.code).toBe(1);
      expect(out.stdout).toBe('');
      // The message has to name what is missing.
      expect(out.stderr).toContain('「制度管理员」');
      expect(out.stderr).toContain('brightrule_policy_admin');
      expect(await ruleNames()).toEqual(before);
    }

    // With the set, the unit whose policies are all 修订中 keeps its rule.
    const revoke = await grantPolicyAdmin(stack, admin);
    const out = await run(script);
    expect(out.code, out.stderr).toBe(0);
    expect(await ruleNames()).toEqual(before);
    await revoke();
    await setOnB({ status: 'published' });
  });

  it('still deletes the rule of a unit whose last policy moved away', async () => {
    const units = (await stack.rows(UNIT)) as Row[];
    const group = String(units.find((u) => u.code === 'DEMO-GROUP')!.id);
    const before = await ruleNames();
    await setOnB({ owning_unit: group });
    const revoke = await grantPolicyAdmin(stack, admin);
    const plan = await run(script, '--dry-run');
    expect(plan.stdout).toContain(`[dry-run] delete ${ruleNameFor(unitB)}`);
    expect(await ruleNames()).toEqual(before);
    const out = await run(script);
    expect(out.code, out.stderr).toBe(0);
    expect(await ruleNames()).toEqual(before.filter((n) => n !== ruleNameFor(unitB)));
    await revoke();
  });

  it('asks what the account may read, not which set it holds', async () => {
    expect(await seesEvery(asAdmin, POLICY)).toBe(false);
    expect(await seesEvery(asAdmin, UNIT)).toBe(true);
    expect(await seesEvery(requestAs(stack, officer), POLICY)).toBe(true);
    const all = ((await stack.rows(POLICY)) as Row[]).length;
    for (const set of [undefined, ...OWN_SETS.map((s) => s.name)]) {
      const reader = await stack.signUp(`sharing-${set ?? 'employee'}@example.com`.replaceAll('_', '-'));
      if (set) {
        const granted = await asAdmin('POST', '/data/sys_user_permission_set', { user_id: (await stack.contextFor(reader)).userId, permission_set: set });
        expect(granted.status).toBe(201);
      }
      expect(await seesEvery(requestAs(stack, reader), POLICY), set).toBe(!!set);
      // The report and the reads themselves agree.
      expect(((await stack.rows(POLICY, {}, { as: reader })) as Row[]).length === all, set).toBe(!!set);
    }
  });
});

// What the script makes of the access report, on a small fake server with one
// unit that still owns a policy and one rule that looks left over.
describe('the access report', () => {
  type Report = { status?: number; body: unknown };
  const layers = (over: Record<string, [string, string?]> = {}) =>
    Object.entries({ owd_baseline: ['narrows'], depth: ['neutral', "Effective read depth: 'own'"], vama_bypass: ['not_applicable'], ...over }).map(
      ([layer, [verdict, detail]]) => ({ layer, verdict, detail }),
    );
  const everyRow = { body: { allowed: true, readFilter: null, layers: layers({ vama_bypass: ['widens'] }) } };

  function fake(reports: Partial<Record<string, Report>>) {
    const writes: string[] = [];
    const stored = (r: ReturnType<typeof desiredRule>) => ({ ...r, object_name: r.object, recipient_type: r.recipientType, recipient_id: r.recipientId, access_level: r.accessLevel });
    const rules = [stored(desiredRule('old', '旧单位')), stored(desiredExternalRule('national_rule', 'old', '旧单位'))];
    const request: ApiRequest = async (method, target) => {
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
      const u = new URL(target, 'http://env.test');
      if (u.pathname === '/security/explain') {
        const r: Report = reports[u.searchParams.get('object')!] ?? everyRow;
        return json(r.body, r.status);
      }
      if (method !== 'GET') {
        writes.push(`${method} ${target}`);
        return json({});
      }
      if (u.pathname === '/sharing/rules') return json({ data: rules });
      if (u.pathname === `/data/${UNIT}/a`) return json({ record: { id: 'a', name: '示例甲公司' } });
      const row = u.pathname === `/data/${POLICY}` ? { id: 'p', owning_unit: 'a' } : { id: 'a', name: '示例甲公司', parent_business_unit_id: null };
      return json({ records: u.searchParams.get('skip') === '0' ? [row] : [] });
    };
    return { request, writes };
  }

  const published = { status: 'published' };
  const vama = layers({ vama_bypass: ['widens'] });
  it.each<[string, boolean | undefined, Report]>([
    ['View All and no row rule', true, everyRow],
    ['a row rule that lets every row through (制度管理员)', true, { body: { allowed: true, readFilter: { $or: [published, {}] }, layers: vama } }],
    ['an organization-wide read depth', true, { body: { allowed: true, readFilter: null, layers: layers({ depth: ['widens', "Effective read depth: 'org' (…)"] }) } }],
    ['an object that is not private', true, { body: { allowed: true, readFilter: null, layers: layers({ owd_baseline: ['neutral'] }) } }],
    ['View All, but published rows only (platform administrator)', false, { body: { allowed: true, readFilter: published, layers: vama } }],
    ['one narrowed half of an $and', false, { body: { allowed: true, readFilter: { $and: [{}, published] }, layers: vama } }],
    ['own rows only', false, { body: { allowed: true, readFilter: null, layers: layers() } }],
    ['their unit only', false, { body: { allowed: true, readFilter: null, layers: layers({ depth: ['widens', "Effective read depth: 'unit_and_below'"] }) } }],
    ['no read at all', false, { body: { allowed: false, readFilter: null, layers: vama } }],
    ['a server without the report', undefined, { status: 501, body: { code: 'NOT_IMPLEMENTED' } }],
    ['an answer of another shape', undefined, { body: { ok: true } }],
  ])('%s → %s', async (_what, sees, report) => {
    expect(await seesEvery(fake({ [POLICY]: report }).request, POLICY)).toBe(sees);
  });

  it('deletes the left-over rules when everything is seen', async () => {
    const { request, writes } = fake({});
    expect((await reconcilePolicyUnitRules(request)).removed).toEqual([ruleNameFor('old')]);
    expect((await reconcileExternalRuleRules(request)).removed).toEqual([externalRuleNameFor('national_rule', 'old')]);
    expect(writes.filter((w) => w.startsWith('DELETE'))).toHaveLength(2);
  });

  it('writes nothing when part is hidden: policies for the unit rules, units for the external ones', async () => {
    const narrowed = { body: { allowed: true, readFilter: published, layers: vama } };
    const policies = fake({ [POLICY]: narrowed });
    await expect(reconcilePolicyUnitRules(policies.request)).rejects.toThrow('brightrule_policy_admin');
    expect(policies.writes).toEqual([]);
    const units = fake({ [UNIT]: narrowed });
    await expect(reconcileExternalRuleRules(units.request)).rejects.toThrow('sys_business_unit');
    expect(units.writes).toEqual([]);
  });

  it('without a report it adds what is missing, deletes nothing and fails, on a dry run too', async () => {
    const silent = { status: 501, body: {} };
    for (const dryRun of [true, false]) {
      const { request, writes } = fake({ [POLICY]: silent, [UNIT]: silent });
      await expect(reconcilePolicyUnitRules(request, { dryRun })).rejects.toThrow(RULE_PREFIX + 'old');
      await expect(reconcileExternalRuleRules(request, { dryRun })).rejects.toThrow(EXTERNAL_RULE_PREFIX + 'n_old');
      expect(writes).toEqual(dryRun ? [] : Array(4).fill('POST /sharing/rules'));
    }
  });
});
