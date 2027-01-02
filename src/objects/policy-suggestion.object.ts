import { P } from '@objectstack/spec';
import { ObjectSchema, Field } from '@objectstack/spec/data';

/**
 * 制度意见 — one opinion on a policy (brightrule#57; was 「AI 建议」, #48).
 *
 * Three sources file here: an AI diagnosis of a policy, a problem that came up
 * while an employee asked the AI about policies, and an employee's own
 * opinion (集团规范附件 1《规章制度执行意见反馈表》). The machine name stays
 * `brightrule_policy_suggestion` so no data moves.
 *
 * - **Not a child of the policy.** 所属制度 is an optional lookup: a 制度空白
 *   opinion has no policy, and an opinion outlives the policy it was on (the
 *   year-end review of 立改废 counts them).
 * - **The policy office's alone** (2026-12-06): only 制度管理员 is granted the
 *   object, and sees and works every opinion (`viewAllRecords` /
 *   `modifyAllRecords`). Employees do not file opinions for now.
 * - **A new opinion takes four fields**: 所属制度, 涉及条款, 意见, 建议改法. The
 *   intake hook (src/qa/policy-suggestion-intake.hook.ts) derives 大类, 来源
 *   and 处理状态.
 * - A new opinion is 待处理 at once: there is no triage step, since the same
 *   administrator would read it twice. 类别 and 严重程度 are optional.
 * - A policy administrator works each one
 *   through 处理状态, discussing it in the record's own comments.
 *
 * `quote` is taken from the redacted body (`body_md`), never the original.
 *
 * The edit form follows the field groups, in declaration order: the short
 * fields of a group share a row, each multi-line text takes its own. The
 * create form asks for those four fields only (`showOnCreate`).
 *
 * A field's `description` is the help line under it on the form, so it is
 * written for the person filling it in; notes for developers are comments.
 * What the system alone writes and reads (AI 分类结论, 诊断批次, 诊断时间,
 * 运行记录) is `hidden`, not `readonly`: the diagnosis import writes it over
 * the API as an administrator, and a `readonly` field would drop that.
 */
export const PolicySuggestion = ObjectSchema.create({
  name: 'brightrule_policy_suggestion',
  sharingModel: 'private',
  label: '制度意见',
  pluralLabel: '制度意见',
  icon: 'message-square-warning',
  nameField: 'suggestion_no',
  description: '对制度的意见：AI 诊断、问询中暴露、员工提交，由制度管理员处理',

  // Record comments (and @ mentions) carry the discussion; on by default, said
  // here because the design relies on it.
  enable: { feeds: true },

  searchableFields: ['suggestion_no', 'finding', 'article'],

  fieldGroups: [
    { key: 'finding', label: '意见' },
    { key: 'triage', label: '分类' },
    { key: 'handling', label: '处理' },
  ],

  fields: {
    suggestion_no: Field.autonumber({ label: '编号', autonumberFormat: 'YJ-{00000}', group: 'finding' }),
    policy: Field.lookup('brightrule_policy', {
      label: '所属制度',
      group: 'finding',
      deleteBehavior: 'set_null',
      description: '没有对应的制度时不填',
      // The reverse list on the policy's page.
      relatedListTitle: '制度意见',
    }),
    article: Field.text({
      label: '涉及条款',
      maxLength: 200,
      group: 'finding',
      description: '如「第五条」；针对全文时不填',
    }),
    related_policy: Field.lookup('brightrule_policy', {
      label: '相关制度',
      showOnCreate: false,
      group: 'finding',
      deleteBehavior: 'set_null',
      description: '意见还涉及另一份制度时选，如两份制度冲突',
      // Hidden on the other policy's page (brightrule#58 review): 所属制度's
      // list is the one readers look for.
      relatedList: false,
    }),
    finding: Field.textarea({ label: '意见', required: true, group: 'finding' }),
    suggestion: Field.textarea({ label: '建议改法', group: 'finding' }),
    quote: Field.textarea({
      label: '原文摘录',
      showOnCreate: false,
      group: 'finding',
    }),
    inquiry_excerpt: Field.textarea({
      label: '问询原文',
      showOnCreate: false,
      group: 'finding',
      // The employee's question and the gist of the AI's answer.
      visibleWhen: P`record.source == "inquiry"`,
    }),
    source: Field.select({
      label: '来源',
      // Set once, when the opinion is filed.
      readonlyWhen: P`record.source != null`,
      showOnCreate: false,
      group: 'finding',
      options: [
        { label: 'AI 诊断', value: 'ai_diagnosis' },
        { label: '问询暴露', value: 'inquiry' },
        { label: '员工提交', value: 'employee' },
        { label: '导入校验', value: 'import_check' },
      ],
    }),

    category: Field.select({
      label: '类别',
      showOnCreate: false,
      group: 'triage',
      options: [
        { label: '表述歧义', value: 'ambiguity' },
        { label: '可执行性', value: 'enforceability' },
        { label: '条款缺失', value: 'missing_clause' },
        { label: '内部矛盾', value: 'internal_conflict' },
        { label: '与其他制度冲突', value: 'cross_policy_conflict' },
        { label: '引用已废止制度', value: 'abolished_reference' },
        { label: '合规性', value: 'compliance' },
        { label: '内容过时', value: 'outdated' },
        { label: '制度空白', value: 'policy_gap' },
        { label: '有制度没找到', value: 'not_found' },
        { label: '制度信息有误', value: 'metadata_error' },
      ],
    }),
    severity: Field.select({
      label: '严重程度',
      showOnCreate: false,
      group: 'triage',
      options: [
        { label: '高', value: 'high', color: '#EF4444' },
        { label: '中', value: 'medium', color: '#F59E0B' },
        { label: '低', value: 'low', color: '#6B7280' },
      ],
    }),
    category_group: Field.select({
      label: '大类',
      showOnCreate: false,
      group: 'triage',
      // Derived from 类别 by the intake hook.
      readonly: true,
      options: [
        { label: '制度缺陷', value: 'defect' },
        { label: '匹配不上', value: 'unmatched' },
        { label: '制度信息', value: 'metadata' },
      ],
    }),
    triage: Field.json({
      label: 'AI 分类结论',
      // The suggested category, severity, reason, confidence and handler.
      hidden: true,
    }),

    status: Field.select({
      label: '处理状态',
      showOnCreate: false,
      group: 'handling',
      options: [
        { label: '待处理', value: 'open', color: '#F59E0B' },
        { label: '讨论中', value: 'discussing', color: '#3B82F6' },
        { label: '已采纳', value: 'accepted', color: '#10B981' },
        { label: '不采纳', value: 'rejected', color: '#6B7280' },
        { label: '重复', value: 'duplicate', color: '#9CA3AF' },
      ],
    }),
    assignee: Field.lookup('sys_user', { label: '处理人', group: 'handling', showOnCreate: false }),
    duplicate_of: Field.lookup('brightrule_policy_suggestion', {
      label: '与哪条意见重复',
      showOnCreate: false,
      group: 'handling',
      deleteBehavior: 'set_null',
      description: '选正在处理的那条意见，本条不再单独处理',
      // Only a 重复 opinion points at another one, and it has to: moving the
      // status to 重复 asks for it there and then.
      visibleWhen: P`record.status == "duplicate"`,
      requiredWhen: P`record.status == "duplicate"`,
      // The number alone does not say which opinion it is. Labels are written
      // out: the picker shows a bare field name in English.
      lookupColumns: [
        { field: 'suggestion_no', label: '编号' },
        { field: 'finding', label: '意见' },
        { field: 'policy', label: '所属制度' },
        { field: 'article', label: '涉及条款' },
        { field: 'status', label: '处理状态' },
      ],
      allowCreate: false,
      // The reverse list on the other opinion's page read as 制度意见 under a
      // 制度意见, with an 添加 button that files a duplicate on purpose.
      relatedList: false,
    }),
    resolution: Field.textarea({
      label: '处理说明',
      showOnCreate: false,
      group: 'handling',
    }),

    batch_id: Field.text({
      label: '诊断批次',
      maxLength: 64,
      // One number for all the opinions one diagnosis run wrote.
      hidden: true,
    }),
    diagnosed_at: Field.datetime({ label: '诊断时间', hidden: true }),
    run_info: Field.json({
      label: '运行记录',
      // Model, tokens, duration, the dimensions diagnosed and the body's hash.
      hidden: true,
    }),
  },
});
