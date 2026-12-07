import { definePermissionSet } from '@objectstack/spec/security';
import { POLICY_DIAGNOSE_CAPABILITY, POLICY_MAINTAIN_CAPABILITY, SUGGESTION_HANDLE_CAPABILITY } from './capabilities.js';

/** Everything on one object: read and edit every record, past sharing, and read every field (protocol 19: View All / Modify All no longer vote on fields). */
const ALL = {
  allowCreate: true,
  allowRead: true,
  allowEdit: true,
  allowDelete: true,
  viewAllRecords: true,
  modifyAllRecords: true,
  viewAllFields: true,
} as const;

/**
 * 制度管理员 — the policy office (brightrule#48, docs/policy-admin.md).
 *
 * Reads and edits every policy, attachment and 制度意见 (which only this set
 * opens), and holds 制度诊断, the capability the 「AI 诊断」 action requires. Assigned per person
 * (`sys_user_permission_set`); never a default.
 *
 * Its holders hold 问询人 too, whose row-level rule reads published policies
 * only (brightrule#70). Read rules of the sets a user holds OR-combine, and
 * View All does not pass them on a public_read object, so this set carries an
 * allow-all rule on 制度: the policy office reads drafts, policies under
 * revision and abolished ones, and edits them (an edit reaches the rows a
 * read reaches). Attachments follow their policy.
 */
export const PolicyAdminPermissionSet = definePermissionSet({
  name: 'brightrule_policy_admin',
  label: '制度管理员',
  description: '制度、制度附件、制度意见全部可读可改；可处理制度意见，可在制度上运行 AI 诊断',
  objects: {
    brightrule_policy: ALL,
    brightrule_policy_attachment: ALL,
    brightrule_policy_clause: ALL,
    brightrule_policy_suggestion: ALL,
    // Read only: the 所属单位 picker lists the units (brightrule#52); the
    // units are maintained by the platform's administrators.
    sys_business_unit: { allowRead: true },
  },
  systemPermissions: [POLICY_DIAGNOSE_CAPABILITY, POLICY_MAINTAIN_CAPABILITY, SUGGESTION_HANDLE_CAPABILITY],
  rowLevelSecurity: [
    {
      name: 'brightrule_policy_admin_all_policies',
      label: '读全部制度',
      description: '制度管理员读全部制度，含草稿、修订中、已废止；越过问询人的「只读已发布制度」（brightrule#70）',
      object: 'brightrule_policy',
      operation: 'select',
      using: 'true',
    },
  ],
});
