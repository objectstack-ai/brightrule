import { ObjectSchema, Field } from '@objectstack/spec/data';
import { F } from '@objectstack/spec';
import { POLICY_MAINTAIN_CAPABILITY } from '../security/capabilities.js';

/**
 * 制度主表 — one row per policy, and its text (brightrule#45).
 *
 * The data comes from the policy file itself — its body and its 制度信息表
 * (policy info table) — through the import tool (`tools/redact`); nobody
 * re-keys it by hand. So the policy is one flat table: the body is a field of
 * the policy (`body_md`), and the only child that carries its text is 制度附件
 * (`brightrule_policy_attachment`, master-detail). There are no versions: a
 * revision overwrites the body, and the original file (`original_file`) is the
 * archive of what was issued.
 *
 * The original text lives ONLY in `original_file` (the docx / PDF as issued);
 * `body_md` is the redacted Markdown produced offline by `tools/redact`. The
 * original is never stored as a text field: a text field a person can read is
 * one the AI reads on their behalf.
 *
 * The fields an issuing notice carries (brightrule#52, docs/policy-source-fields.md):
 * `owning_unit` 所属单位 (a lookup to the platform business unit — the anchor
 * of per-company visibility), `issued_date`, `issuance_type` (印发 / 转发 /
 * 参照执行), `addressees` (主送, verbatim) and `is_trial`, which a hook derives
 * from the title (src/qa/policy-trial.hook.ts).
 *
 * 制度分类 / 制度大类 / 制度层级 follow the group's policy system, 「三类三层级」
 * (brightrule#54, docs/policy-category-level.md): `category` is one of the 12
 * 小类, `category_group` the major class a hook derives from it
 * (src/qa/policy-category-group.hook.ts), `policy_level` one of three levels.
 *
 * `parent_policy` (上级制度, brightrule#48) names the group policy this one
 * forwards or follows, or the policy above it in the hierarchy; a policy that
 * names itself is refused (src/qa/policy-parent.hook.ts). Opinions on a
 * policy — AI diagnosis findings and employees' own — are 「制度意见」
 * (`brightrule_policy_suggestion`, docs/policy-suggestion.md), which look the
 * policy up rather than hang under it.
 *
 * `status` decides whether the AI answers from a policy: only a published
 * one (src/skills/policy-inquiry.skill.ts). There is no clause table
 * (brightrule#19): the articles live in `body_md`, indexed by `article_index`.
 *
 * Named `brightrule_policy`, never bare `policy`: on this platform *policy*
 * means a permission / security policy (AGENTS.md).
 */
export const Policy = ObjectSchema.create({
  name: 'brightrule_policy',
  // Private: an employee reads only the policies a sharing rule opens to them
  // (brightrule#74, docs/visibility.md dimension 2). A policy of unit X is
  // shared with X and every unit under it by the rule
  // `brightrule_policy_unit_<X's id>`, one rule per owning unit, which
  // scripts/sharing/policy-unit-sharing.mjs creates and removes (the unit ids
  // differ per environment, so these rules cannot be declared here). A unit
  // with no rule yet means its policies are hidden, never leaked. 制度管理员
  // reads every policy past sharing (viewAllRecords).
  sharingModel: 'private',
  label: '制度',
  pluralLabel: '制度',
  icon: 'book-open',
  // The record's name everywhere — record links in AI answers, lookup pickers,
  // related lists — carries the owning unit, since sibling companies issue
  // policies of the same title (差旅费管理办法 …). Stored, so it is searchable
  // and sortable; see `display_name`.
  nameField: 'display_name',
  description: '每份制度一行：制度信息、正文和原件都在这里，附件在「制度附件」里',

  // The create form asks for what a new policy needs (制度名称, 所属单位, 制度分类,
  // 制度层级, 文号, 生效日期, 正文, 原件); everything else is filled in later on the
  // edit form (`showOnCreate: false`), and 试行 / 制度大类 fill themselves. The
  // edit form follows the groups below; what the import tool alone keeps (条号
  // 索引, 字数, token, 哈希) is `hidden`.
  //
  // A field's `description` is the help line under it on the form, so it is
  // written for the person filling it in; notes for developers are comments.
  fieldGroups: [
    {
      key: 'basic',
      label: '制度信息',
      fields: ['title', 'owning_unit', 'category', 'policy_level', 'doc_no', 'effective_date', 'policy_no', 'status', 'category_group', 'is_trial'],
    },
    { key: 'content', label: '正文', fields: ['body_md', 'original_file'] },
    {
      key: 'more',
      label: '发文与归口',
      collapse: 'collapsed',
      fields: [
        'issuance_type', 'issuing_unit', 'issued_date', 'department', 'co_departments', 'next_review_date',
        'review_body', 'decision_body', 'display_name', 'addressees', 'summary',
      ],
    },
    { key: 'related', label: '关联制度', collapse: 'collapsed', fields: ['parent_policy', 'related_policies', 'related_documents'] },
    { key: 'images', label: '图片核对', collapse: 'collapsed', fields: ['has_images', 'images_need_review'] },
  ],

  fields: {
    title: Field.text({ label: '制度名称', required: true, searchable: true, maxLength: 200 }),
    // 「所属单位：制度名称」 (the unit first: many titles already end in a bracket, 「（试行）」), computed and stored on every write. It reads the
    // unit's name through `owning_unit` at that write, so renaming a unit needs
    // `os migrate stored-expressions --object brightrule_policy --field display_name --changed --apply`.
    display_name: Field.text({
      showOnCreate: false,
      label: '显示名称',
      maxLength: 320,
      searchable: true,
      expression: F`record.?owning_unit.?name.orValue('') == '' ? record.title : record.?owning_unit.?name.orValue('') + '：' + record.title`,
      description: '自动生成',
    }),
    policy_no: Field.text({ showOnCreate: false, label: '制度编号', maxLength: 50 }),
    doc_no: Field.text({
      label: '文号',
      searchable: true,
      maxLength: 100,
      description: '如「XX字〔2026〕1号」',
    }),
    issuance_type: Field.select({
      defaultValue: 'issue',
      showOnCreate: false,
      label: '文件性质',
      description: '转发、参照执行的，请在「上级制度」里选原制度',
      options: [
        { label: '印发', value: 'issue', default: true },
        { label: '转发', value: 'forward' },
        { label: '参照执行', value: 'reference' },
      ],
    }),
    category: Field.select({
      label: '制度分类',
      // The twelve 小类 of the group's policy system (规章制度体系管理规范, 第四条),
      // labelled as it words them. The values of the first five predate this
      // list and stay as they were (seed data and stored records use them); only
      // their labels moved to the policy system's own wording (brightrule#54).
      options: [
        { label: '公司治理类', value: 'governance' },
        { label: '战略投资管理类', value: 'strategy' },
        { label: '经营管理类', value: 'operations' },
        { label: '人力资源管理类', value: 'hr' },
        { label: '财务管理类', value: 'finance' },
        { label: '资产管理类', value: 'asset' },
        { label: '审计合规类', value: 'compliance' },
        { label: '安全环保监管类', value: 'safety' },
        { label: '科技与工程管理类', value: 'tech' },
        { label: '数字化管理类', value: 'it' },
        { label: '党工纪类', value: 'party' },
        { label: '综合行政类', value: 'admin' },
      ],
    }),
    // 三类 — the policy system's 3 major classes above the 12 小类 (brightrule#54).
    // Derived from `category` on insert and when the category changes
    // (src/qa/policy-category-group.hook.ts); not `readonly`, so a maintainer
    // can correct it, as with `is_trial`.
    category_group: Field.select({
      showOnCreate: false,
      label: '制度大类',
      description: '按制度分类自动带出',
      options: [
        { label: '治理类', value: 'governance' },
        { label: '经营管理类', value: 'operations' },
        { label: '党工纪类', value: 'party' },
      ],
    }),
    // 三层级 — and the order of precedence: a level-1 policy prevails over a
    // level-2 one, a level-2 over a level-3 (第四条). The info table's own
    // wording (「三级经营制度」…) stays in the body's 制度信息 table.
    //
    // 外部规定 (docs/external-regulations.md): national, provincial and city
    // laws and rules the policies refer to (「按国家规定执行」) are stored here
    // too, marked by one of the three `*_rule` levels. Such a record is not a
    // policy of any unit: it has no owning unit, category or 大类, is read by
    // everyone through its own sharing rule, and the AI answers from it only
    // where the policies say nothing or defer to the state. The 1-2-3 order of
    // precedence holds between policies only. Every list of "policies" leaves
    // these three levels out; a missing level is a policy, not a rule.
    policy_level: Field.select({
      label: '制度层级',
      description: '一级效力最高；国家、省级、市级规定指外部法规',
      options: [
        { label: '一级（公司基本管理制度）', value: 'level_1' },
        { label: '二级（部门基本制度）', value: 'level_2' },
        { label: '三级（配套管理细则）', value: 'level_3' },
        { label: '国家规定（法律法规）', value: 'national_rule' },
        { label: '省级规定', value: 'provincial_rule' },
        { label: '市级规定', value: 'municipal_rule' },
      ],
    }),
    // A lookup to the platform's business unit (sys_business_unit), so the
    // per-company sharing rules (docs/visibility.md, dimension 2) can name the
    // unit and the units under it. `restrict`: a unit that still owns policies
    // cannot be deleted. No unit name is written in this metadata.
    owning_unit: Field.lookup('sys_business_unit', {
      label: '所属单位',
      deleteBehavior: 'restrict',
      description: '该单位及下级单位的员工可以看到；外部法规不填',
    }),
    issuing_unit: Field.text({
      showOnCreate: false,
      label: '发文单位',
      maxLength: 100,
      description: '按发文通知上的写法填写',
    }),
    department: Field.text({ showOnCreate: false, label: '归口部门', maxLength: 100 }),
    co_departments: Field.text({ showOnCreate: false, label: '协同部门', maxLength: 200 }),
    review_body: Field.text({ showOnCreate: false, label: '审议主体', maxLength: 100 }),
    decision_body: Field.text({ showOnCreate: false, label: '决议主体', maxLength: 100 }),
    addressees: Field.textarea({
      showOnCreate: false,
      label: '主送',
      description: '如「集团机关各部室、各下属企业」',
    }),
    summary: Field.textarea({
      showOnCreate: false,
      label: '目录摘要',
      description: '一两句话说明本制度管什么',
    }),
    status: Field.select({
      defaultValue: 'draft',
      showOnCreate: false,
      label: '状态',
      options: [
        { label: '草稿', value: 'draft', color: '#6B7280', default: true },
        { label: '已发布', value: 'published', color: '#10B981' },
        { label: '修订中', value: 'revising', color: '#F59E0B' },
        { label: '已废止', value: 'abolished', color: '#EF4444' },
      ],
    }),
    // Derived from the title on insert and when the title changes
    // (src/qa/policy-trial.hook.ts); not `readonly`, which would strip the
    // hook's write and a maintainer's correction alike.
    is_trial: Field.boolean({
      showOnCreate: false,
      label: '试行',
      defaultValue: false,
      description: '按制度名称自动判断',
    }),
    issued_date: Field.date({ showOnCreate: false, label: '印发日期', description: '发文通知落款的日期' }),
    effective_date: Field.date({ label: '生效日期' }),
    next_review_date: Field.date({ showOnCreate: false, label: '下次复审日' }),

    // 两份都由导入工具从制度信息表填写：原文照录（含库外的法规、文件名），
    // 以及其中名称与库内制度完全一致的那几份（brightrule#45，替代原来的制度关系对象）。
    related_documents: Field.textarea({
      showOnCreate: false,
      label: '关联制度 / 文件',
      description: '可以写系统里没有的法规和文件',
    }),
    parent_policy: Field.lookup('brightrule_policy', {
      showOnCreate: false,
      label: '上级制度',
      description: '本制度转发、参照执行的制度，或它的上一级制度',
      // The reverse list on the parent's page: the policies under it.
      relatedListTitle: '下级制度',
    }),
    related_policies: Field.lookup('brightrule_policy', {
      showOnCreate: false,
      label: '相关制度',
      multiple: true,
      description: '系统里已有的制度',
      // No reverse list: the forward field already shows the relation, and a
      // list of 「policies naming this one」 only confused readers.
      relatedList: false,
    }),

    body_md: Field.markdown({
      label: '正文',
      description: 'AI 按正文作答，请填写脱敏后的内容。章节标题以「## 」开头，条文写成「**第一条** 内容」',
    }),
    // Set by the import: pictures, charts, formulas or embedded objects, which
    // the Markdown only marks (「（图片）」).
    has_images: Field.boolean({
      showOnCreate: false,
      label: '含图片',
      defaultValue: false,
      description: '图片里的内容 AI 读不到',
    }),
    images_need_review: Field.boolean({
      showOnCreate: false,
      label: '图片待核对',
      defaultValue: false,
      description: '图片内容需要补录成文字时勾选',
    }),

    original_file: Field.file({ label: '正文原件（Word / PDF）' }),
    article_index: Field.json({
      hidden: true,
      label: '条号索引',
      description: '每一条：{ article, chapter, redacted: [起, 止] }，偏移按正文的码点计；作答时直接读 body_md 即可',
    }),
    text_chars: Field.number({ hidden: true, label: '字数', scale: 0, min: 0, description: '正文的字数（码点数）；0 表示还没有正文' }),
    text_tokens: Field.number({ hidden: true, label: 'Token 估算', scale: 0, min: 0 }),
    content_hash: Field.text({
      hidden: true,
      label: '内容哈希',
      maxLength: 64,
      description: '正文原件文件字节的 SHA-256（十六进制）；不传文件时为脱敏 Markdown 的 SHA-256，导入去重用',
    }),
    // How long a clause may be before the clause sync cuts it again, for this
    // policy alone (src/qa/policy-clause.hook.ts, docs/policy-clause-split.md).
    // No default: empty keeps the standard cut. On no screen (`hidden`); a
    // policy administrator sets it over the API, so it is not `readonly`, which
    // would drop that write. `requiredPermissions` keeps everyone else from
    // reading or writing it.
    clause_max_chars: Field.number({
      hidden: true,
      label: '检索分段',
      scale: 0,
      min: 200,
      max: 800,
      requiredPermissions: [POLICY_MAINTAIN_CAPABILITY],
      description: '条款超过多少字就按自然段再切，200 到 800；不填按 800。改后自动重切条款、更新向量',
    }),
  },
});
