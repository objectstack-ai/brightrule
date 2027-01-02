import { defineAction } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';
import { POLICY_DIAGNOSE_CAPABILITY } from '../security/capabilities.js';

/** What the 「AI 诊断」 buttons answer until diagnosis is built. */
export const DIAGNOSE_PENDING_MESSAGE = 'AI 诊断功能建设中，敬请期待';

/**
 * AI 诊断 — diagnose a policy and file what is found as 「制度意见」
 * (brightrule#48, docs/policy-admin.md).
 *
 * Placeholders for now: the bodies write nothing (they are granted no
 * `ctx.api` capability at all) and answer 「AI 诊断功能建设中，敬请期待」. The
 * diagnosis itself cannot be a sandboxed body — the sandbox has no AI call —
 * so it waits for a registered function (self-hosted EE) or the platform's
 * ask-AI action.
 *
 * Two actions, because the platform shows their answers differently: one
 * policy (its page, its list row) gets a plain notice; ticked rows get a
 * result dialog that counts successes and never shows a success's message, so
 * there the placeholder refuses, or it would read 「成功 2 / 2」. Make them one
 * action (`locations: ['record', 'selection']`) when diagnosis is built.
 *
 * Not shown on external rules: the group cannot revise them.
 *
 * `requiredPermissions` is the one gate, on both surfaces (ADR-0066 D4): the
 * platform action door answers 403 to a caller without 制度诊断, and the
 * console hides the button from them. Only 制度管理员 grants it. Not exposed to
 * AI agents.
 */
const OWN_POLICY = P`!(record.policy_level in ["national_rule", "provincial_rule", "municipal_rule"])`;

/** One policy: its page and its list row. */
export const DiagnosePolicyAction = defineAction({
  name: 'brightrule_policy_diagnose',
  label: 'AI 诊断',
  icon: 'sparkles',
  objectName: 'brightrule_policy',
  type: 'script',
  locations: ['record'],
  visible: OWN_POLICY,
  requiredPermissions: [POLICY_DIAGNOSE_CAPABILITY],
  body: {
    language: 'js',
    source: `return { ok: true, message: '${DIAGNOSE_PENDING_MESSAGE}' };`,
    capabilities: [],
  },
  successMessage: DIAGNOSE_PENDING_MESSAGE,
  refreshAfter: false,
});

/** The policies ticked in a list. */
export const DiagnosePoliciesAction = defineAction({
  name: 'brightrule_policy_diagnose_selected',
  label: 'AI 诊断',
  icon: 'sparkles',
  objectName: 'brightrule_policy',
  type: 'script',
  locations: ['selection'],
  execution: 'perRecord',
  visible: OWN_POLICY,
  requiredPermissions: [POLICY_DIAGNOSE_CAPABILITY],
  refusals: { DIAGNOSE_PENDING: { message: DIAGNOSE_PENDING_MESSAGE, status: 409 } },
  body: {
    language: 'js',
    source: `throw Object.assign(new Error('DIAGNOSE_PENDING'), { code: 'DIAGNOSE_PENDING' });`,
    capabilities: [],
  },
  refreshAfter: false,
});
