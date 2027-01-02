import { defineAction } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';
import { SUGGESTION_HANDLE_CAPABILITY } from '../security/capabilities.js';

/**
 * Close a 制度意见 in one click: 「采纳」 sets 处理状态 to 已采纳, 「忽略」 to
 * 不采纳 (no separate status: fewer states, one count for the year-end
 * review), 「重复」 to 重复. Each records the clicker as 处理人. 采纳 and 忽略
 * take 处理说明 from the dialog — optional on 采纳, required on 忽略, so the
 * reason for not changing the policy is kept; 重复 asks which opinion this one
 * repeats (the intake hook refuses the opinion itself).
 *
 * Shown only while the opinion is still open (待处理 / 讨论中), on the
 * record page, on each list row, and in the selection bar once rows are
 * ticked on any 制度意见 list: `execution: 'perRecord'` writes each ticked
 * row.
 *
 * The body runs trusted (it passes field permissions), so
 * `requiredPermissions` is the gate: only 制度管理员 holds 制度意见处理.
 */
const OPEN_STATUSES = P`record.status in ["open", "discussing"]`;

function closeBody(status: 'accepted' | 'rejected' | 'duplicate') {
  return {
    language: 'js' as const,
    source: `
      const patch = { id: ctx.recordId, status: '${status}' };
      if (ctx.user && ctx.user.id) patch.assignee = ctx.user.id;
      if (typeof input.resolution === 'string' && input.resolution.trim() !== '') {
        patch.resolution = input.resolution;
      }
      if (input.duplicate_of) patch.duplicate_of = input.duplicate_of;
      await ctx.api.object('brightrule_policy_suggestion').update(patch);
    `,
    capabilities: ['api.write' as const],
  };
}

export const AcceptSuggestionAction = defineAction({
  name: 'brightrule_suggestion_accept',
  label: '采纳',
  order: 1,
  icon: 'check',
  objectName: 'brightrule_policy_suggestion',
  type: 'script',
  locations: ['record', 'selection'],
  execution: 'perRecord',
  visible: OPEN_STATUSES,
  requiredPermissions: [SUGGESTION_HANDLE_CAPABILITY],
  params: [{ field: 'resolution', helpText: '怎么改、由谁改（选填）' }],
  submitText: '采纳',
  body: closeBody('accepted'),
  successMessage: '已采纳',
  refreshAfter: true,
});

export const IgnoreSuggestionAction = defineAction({
  name: 'brightrule_suggestion_ignore',
  label: '忽略',
  order: 2,
  icon: 'x',
  objectName: 'brightrule_policy_suggestion',
  type: 'script',
  locations: ['record', 'selection'],
  execution: 'perRecord',
  visible: OPEN_STATUSES,
  requiredPermissions: [SUGGESTION_HANDLE_CAPABILITY],
  params: [{ field: 'resolution', required: true, helpText: '为什么不改，比如误报、已有规定、不适用' }],
  submitText: '忽略',
  body: closeBody('rejected'),
  successMessage: '已忽略，处理状态为「不采纳」',
  refreshAfter: true,
});

export const DuplicateSuggestionAction = defineAction({
  name: 'brightrule_suggestion_duplicate',
  label: '重复',
  order: 3,
  icon: 'files',
  objectName: 'brightrule_policy_suggestion',
  type: 'script',
  locations: ['record', 'selection'],
  execution: 'perRecord',
  visible: OPEN_STATUSES,
  requiredPermissions: [SUGGESTION_HANDLE_CAPABILITY],
  params: [{ field: 'duplicate_of', required: true, helpText: '选正在处理的那条意见，本条不再单独处理' }],
  submitText: '标为重复',
  body: closeBody('duplicate'),
  successMessage: '已标为重复',
  refreshAfter: true,
});
