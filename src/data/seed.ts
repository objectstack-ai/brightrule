import { defineSeed, seedFile } from '@objectstack/spec/data';
import { Policy } from '../objects/policy.object.js';
import { PolicyAttachment } from '../objects/policy-attachment.object.js';
import { PolicySuggestion } from '../objects/policy-suggestion.object.js';
import { assembleBody, textStats } from './document-text.js';
import { ARTICLES } from './seed-articles.js';
import { LIBRARY } from './library/index.js';
import { UNIT_NAME } from './library/units.js';

// Sample policies — fictional demo data, never loaded in production. Ten are
// written out here and in seed-articles.ts (full-length texts with chapters,
// their attachments and original files), for dev and test; in dev the ninety
// of library/ make it a library of a hundred. Lookups name their parent by its
// seed key: a policy by `policy_no`, because a subsidiary's policy may have the
// same title as the group's; a business unit by its `name`.
// A policy carries its own body (brightrule#45: no versions; there is no clause
// table, brightrule#19); its only child is 制度附件. No inquiries are seeded: an
// inquiry is answered when it is saved, so the demo asks its questions against
// the running app.

const T = '差旅费报销管理办法';
const L = '考勤与休假管理制度';
const S = '信息安全管理规定';
const G = '反商业贿赂与利益冲突管理规定';
const C = '合同管理办法';
// Three policies of two subsidiaries (brightrule#52): one forwards a group
// policy, one follows another, and one is a trial policy of its own.
const FC = `关于转发《${C}》的通知`;
const RS = `关于参照执行《${S}》的通知`;
const AR = '档案管理办法（试行）';
// Two group policies of the other two major classes (brightrule#54): a
// level-1 governance rule and a 党工纪 policy, so the seed covers all three
// classes and all three levels.
const BR = '董事会议事规则';
const PI = '党风廉政建设责任制实施办法';

// ── 业务单元 ────────────────────────────────────────────────────────────────
// The units a policy belongs to (`owning_unit`, a lookup to the platform's
// sys_business_unit): the group, whose 集团机关 issues the group policies,
// three subsidiaries under it, and a branch of the first. Names and codes are synthetic. The object is the
// platform's, so the seed names it with the fields it writes rather than
// importing its definition.
const GROUP = '示例集团';
const UNIT_A = '示例甲公司';
const UNIT_B = '示例乙公司';
const UNIT_C = '示例丙公司';
const BRANCH_A_EAST = '示例甲公司华东分公司';
const BusinessUnit = {
  name: 'sys_business_unit',
  fields: { name: {}, code: {}, kind: {}, parent_business_unit_id: {} },
} as const;
const businessUnits = defineSeed(BusinessUnit, {
  env: ['dev', 'test'],
  externalId: 'code',
  records: [
    { name: GROUP, code: 'DEMO-GROUP', kind: 'company' },
    { name: UNIT_A, code: 'DEMO-A', kind: 'company', parent_business_unit_id: GROUP },
    { name: UNIT_B, code: 'DEMO-B', kind: 'company', parent_business_unit_id: GROUP },
    { name: UNIT_C, code: 'DEMO-C', kind: 'company', parent_business_unit_id: GROUP },
    { name: BRANCH_A_EAST, code: 'DEMO-A-EAST', kind: 'company', parent_business_unit_id: UNIT_A },
  ],
});

/** 试行: the title says 「试行」 or 「暂行」 — what src/qa/policy-trial.hook.ts derives on save. */
const isTrial = (title: string) => /试行|暂行/.test(title);

/**
 * 制度大类: the major class of a 小类 — what src/qa/policy-category-group.hook.ts
 * derives on save.
 */
const categoryGroup = (category: string) =>
  category === 'governance' ? 'governance' : category === 'party' ? 'party' : 'operations';

/** What every group policy's issuing notice says: issued by the group, sent to every unit. */
const GROUP_ISSUE = { owning_unit: GROUP, issuance_type: 'issue', addressees: '集团机关各部室、各下属企业' };

/**
 * The hand-written policies' own fields — the 制度信息表 and issuing notice of each,
 * invented. Every one is published; the related-documents text names one
 * library policy and one outside the library (a name only), as an imported
 * info table does. The seven group policies come first; the subsidiaries'
 * forward and follow two of them (`parent_policy`, brightrule#48).
 */
const POLICY_ROWS = [
  { title: T, ...GROUP_ISSUE, issued_date: '2026-06-20',  policy_no: 'FIN-001', doc_no: '示例集团财字〔2026〕3号', issuing_unit: '集团', category: 'finance', policy_level: 'level_2', department: '财务部', co_departments: '人力资源部', review_body: '总经理办公会', decision_body: '总经理办公会', related_documents: `《费用报销管理规定》、《${L}》`, status: 'published', effective_date: '2026-07-01', next_review_date: '2027-06-30', summary: '国内出差的住宿、交通、补贴标准与报销要求。' },
  { title: L, ...GROUP_ISSUE, issued_date: '2026-02-20',  policy_no: 'HR-002', doc_no: '示例集团人字〔2026〕1号', issuing_unit: '集团', category: 'hr', policy_level: 'level_2', department: '人力资源部', status: 'published', effective_date: '2026-03-01', next_review_date: '2027-02-28', summary: '工作时间、请假类型、年休假与审批权限。' },
  { title: S, ...GROUP_ISSUE, issued_date: '2026-05-08',  policy_no: 'IT-003', doc_no: '示例集团信字〔2026〕2号', issuing_unit: '集团', category: 'it', policy_level: 'level_3', department: '信息技术部', status: 'published', effective_date: '2026-05-15', next_review_date: '2026-12-15', summary: '账号口令、数据分级与外部工具使用要求。' },
  { title: G, ...GROUP_ISSUE, issued_date: '2026-03-25',  policy_no: 'CMP-004', doc_no: '示例集团合字〔2026〕4号', issuing_unit: '集团', category: 'compliance', policy_level: 'level_2', department: '合规部', review_body: '党委会', decision_body: '董事会', status: 'published', effective_date: '2026-04-01', next_review_date: '2027-03-31', summary: '礼品礼金收受标准与利益冲突申报。' },
  { title: C, ...GROUP_ISSUE, issued_date: '2026-05-26',  policy_no: 'CMP-005', doc_no: '示例集团法字〔2026〕5号', issuing_unit: '集团', category: 'compliance', policy_level: 'level_3', department: '法务部', related_documents: `《${G}》`, status: 'published', effective_date: '2026-06-01', next_review_date: '2027-05-31', summary: '合同起草、审查、签署与归档。' },
  { title: BR, ...GROUP_ISSUE, issued_date: '2026-01-10',  policy_no: 'GOV-006', doc_no: '示例集团办字〔2026〕1号', issuing_unit: '集团', category: 'governance', policy_level: 'level_1', department: '董事会办公室', review_body: '党委会', decision_body: '董事会', status: 'published', effective_date: '2026-01-15', next_review_date: '2027-01-14', summary: '董事会会议的召集、通知、表决与记录。' },
  { title: PI, ...GROUP_ISSUE, issued_date: '2026-04-08',  policy_no: 'PTY-007', doc_no: '示例集团纪字〔2026〕2号', issuing_unit: '集团', category: 'party', policy_level: 'level_3', department: '纪检监察室', decision_body: '党委会', status: 'published', effective_date: '2026-04-15', next_review_date: '2027-04-14', summary: '党风廉政建设的责任分工、廉政谈话与考核。' },
  { title: FC, policy_no: 'A-LAW-001', doc_no: '示例甲司办字〔2026〕7号', issuing_unit: '示例甲公司', owning_unit: UNIT_A, issuance_type: 'forward', parent_policy: 'CMP-005', addressees: '本单位各部门、各项目部', category: 'compliance', policy_level: 'level_3', department: '综合办公室', status: 'published', issued_date: '2026-06-10', effective_date: '2026-06-10', next_review_date: '2027-06-09', summary: '转发集团合同管理办法，明确本单位的合同初审部门。' },
  { title: RS, policy_no: 'B-IT-001', doc_no: '示例乙司综字〔2026〕4号', issuing_unit: '示例乙公司', owning_unit: UNIT_B, issuance_type: 'reference', parent_policy: 'IT-003', addressees: '本单位各部门', category: 'it', policy_level: 'level_3', department: '综合部', status: 'published', issued_date: '2026-06-01', effective_date: '2026-06-01', next_review_date: '2026-12-31', summary: '参照执行集团信息安全管理规定，指定本单位信息安全联络人。' },
  { title: AR, policy_no: 'B-ADM-002', doc_no: '示例乙司综字〔2026〕9号', issuing_unit: '示例乙公司', owning_unit: UNIT_B, issuance_type: 'issue', addressees: '本单位各部门', category: 'admin', policy_level: 'level_3', department: '综合部', status: 'published', issued_date: '2026-08-15', effective_date: '2026-09-01', next_review_date: '2027-08-31', summary: '档案的归档、保管与借阅；试行一年。' },
];

/** A policy row with its body: Markdown, article index and sizes (its original is seeded apart, below). */
const withBody = (p: (typeof POLICY_ROWS)[number]) => {
  const { markdown, articleIndex } = assembleBody(
    p.title,
    ARTICLES.filter(([policy]) => policy === p.title).map(([, no, title, text, chapter]) => ({ no, title, text, chapter })),
  );
  const { text_chars, text_tokens } = textStats(markdown);
  return { ...p, is_trial: isTrial(p.title), category_group: categoryGroup(p.category), body_md: markdown, article_index: articleIndex, text_chars, text_tokens, has_images: false };
};

const policies = defineSeed(Policy, {
  env: ['dev', 'test'],
  externalId: 'policy_no',
  records: POLICY_ROWS.map(withBody),
});

// ── 制度库 ──────────────────────────────────────────────────────────────────
// The rest of the library, in the same columns. Dev only: cutting ninety full
// texts into clauses takes longer than a test's boot waits for its seed
// (__tests__/test-config.ts is what a test boots). 限定范围 policies stay out:
// nothing in the app narrows who may read one policy (brightrule#70), so the
// demo would show everyone a text that says it is not for them. Only the
// evaluation loads those.
const LIBRARY_POLICIES = LIBRARY.map((b) => b.policy).filter((p) => !p.restricted_to);

/** 复审日期: a year after the policy takes effect, less a day. */
const reviewDate = (effective: string) => {
  const d = new Date(`${effective}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

const libraryRow = (p: (typeof LIBRARY_POLICIES)[number]) => {
  const { text_chars, text_tokens } = textStats(p.body_md);
  return {
    policy_no: p.key,
    title: p.title,
    ...(p.doc_no ? { doc_no: p.doc_no } : {}),
    issuing_unit: p.unit === 'DEMO-GROUP' ? '集团' : p.issuing_unit,
    owning_unit: UNIT_NAME[p.unit],
    issuance_type: p.issuance_type,
    ...(p.parent ? { parent_policy: p.parent } : {}),
    addressees: p.addressees,
    category: p.category,
    category_group: p.category_group,
    policy_level: p.policy_level,
    department: p.department,
    status: p.status,
    issued_date: p.issued_date,
    effective_date: p.effective_date,
    ...(p.status === 'published' && p.effective_date ? { next_review_date: reviewDate(p.effective_date) } : {}),
    ...(p.summary ? { summary: p.summary } : {}),
    is_trial: p.is_trial,
    body_md: p.body_md,
    article_index: p.article_index,
    text_chars,
    text_tokens,
    has_images: false,
  };
};

const libraryPolicies = defineSeed(Policy, {
  env: ['dev'],
  externalId: 'policy_no',
  records: LIBRARY_POLICIES.map(libraryRow),
});

// ── 原件与附件 ──────────────────────────────────────────────────────────────
// Every hand-written body and attachment carries an original file (the
// library's policies have none, only their text). This repository is
// public and ships no real policy and no docx / PDF (brightrule#4), so each
// original is a SYNTHETIC plain-text placeholder under fixtures/originals/,
// marked 合成示例 in its first line, written into the file field with
// `seedFile` (the build bundles the bytes). `content_hash` is the SHA-256 of
// those bytes; seed-documents.test.ts checks every hash against its file.

/** An original placeholder: package-relative path, download name, SHA-256 of its bytes. */
const original = (path: string, name: string, sha256: string) => ({
  original_file: seedFile(path, { name }),
  content_hash: sha256,
});

/** SHA-256 of each placeholder in fixtures/originals/, by file name. */
const ORIGINAL_SHA256: Record<string, string> = {
  'travel-body.txt': 'e6d43d8e33643698b3a2ec95df851f9f929f6fff63c2637487bddd8af2ba82a1',
  'travel-attachment-1.txt': '9875310d7acafc436892cda080b85ca9b33cfc07499e9b6b8fc6957cd51cfc96',
  'travel-attachment-2.txt': 'b8288933673d9d435309ca3504b96eba77a43f56ada6817945d5730f6da8f909',
  'contract-attachment-1.txt': 'ea7d2e6a31ddb5a1d453ffae33b9a4cb662b6d9c0817bbc424f1e3a52200d1c2',
  'gifts-attachment-1.txt': 'b88a6c70044c1f0a49d5093aaccaabd48a791702d94e4ced047fae5ada3771de',
  'leave-body.txt': 'e53ff21a1b138eeb022811419fdc7f59f21a089b08d0ef950a5e5a9adc525238',
  'security-body.txt': 'ec9e4e0d620e93545898bd52219c57017211afac5f18b0c6f560528a2bac3318',
  'gifts-body.txt': '92e69f74d4e83f5c84e81b8732255bbe777db151914d1377ff8edab65baa6662',
  'contract-body.txt': '67b4ccb33a5ce2727425fae892864fd521d4415459f7971e9a9dd735091646d4',
  'a-contract-forward-body.txt': 'c47a661e0bf654d9cbfa4994ecfe4c7c5ef15acecc12b421f3771d8bca71d316',
  'b-security-reference-body.txt': '8b9361a72a1e50172dbfc0cfb882b4d34ba1913178fdcd3a40e04ab5bed5794f',
  'b-archives-body.txt': 'f9526d42a8ccc861c50a3cd346b26d8b8c906f5cf504869b4df96c6271625e1a',
  'board-rules-body.txt': '740984fa43dcb72c2ead19345ef5ded24064e364b6ebfcb016653deb7cf3f155',
  'integrity-body.txt': 'f6387330bc2d8a9e40cec614cb7b645392c2d3c1f377f313574b6d8c890d3bbc',
};

/** The file-name stem of each sample policy's placeholders. */
const FILE_STEM: Record<string, string> = {
  [T]: 'travel',
  [L]: 'leave',
  [S]: 'security',
  [G]: 'gifts',
  [C]: 'contract',
  [FC]: 'a-contract-forward',
  [RS]: 'b-security-reference',
  [AR]: 'b-archives',
  [BR]: 'board-rules',
  [PI]: 'integrity',
};

const originalOf = (file: string, name: string) =>
  original(`fixtures/originals/${file}`, name, ORIGINAL_SHA256[file]);

// The body originals, as a dataset of their own that only fills two columns of
// the policies above. A seed file exists only in a built package: a load from
// source (vitest's stack) refuses the dataset that names one, and a policy row
// that carried its file would take every attachment down with it.
const policyOriginals = defineSeed(Policy, {
  env: ['dev', 'test'],
  externalId: 'policy_no',
  mode: 'update',
  records: POLICY_ROWS.map((p) => ({
    policy_no: p.policy_no,
    ...originalOf(`${FILE_STEM[p.title]}-body.txt`, `${p.title}（合成示例原件）.txt`),
  })),
});

/** 附件 1 — a table that is part of the rule, so the AI reads it with the body. */
const LODGING_TABLE = [
  '# 附件 1 住宿标准表',
  '',
  '| 城市类别 | 城市 | 每晚上限（元） |',
  '|---|---|---|',
  '| 一线城市 | 北京、上海、广州、深圳 | 600 |',
  '| 其他城市 | 一线城市以外的城市 | 400 |',
  '',
  '超标部分由个人承担。',
  '',
].join('\n');

/** 合同管理办法 附件1 — a ledger to fill in; its columns are part of the rule. */
const CONTRACT_LEDGER = [
  '# 附件1 合同台账',
  '',
  '| 序号 | 合同编号 | 合同名称 | 对方名称 | 金额（元） | 签订日期 | 履行状态 | 已收付金额（元） | 承办人 |',
  '|---|---|---|---|---|---|---|---|---|',
  '| 1 | | | | | | 未履行 / 履行中 / 已完成 / 已终止 | | |',
  '',
  '填表说明：',
  '',
  '1. 合同编号按签订顺序填写，补充协议使用原合同编号加“补1”“补2”。',
  '',
  '2. 外币合同按签订当日汇率折算为人民币，并在合同名称后注明币种。',
  '',
  '3. 每月 5 日前报送电子版，每季度末月另报一份经部门负责人签字的纸质版。',
  '',
].join('\n');

// An attachment's title is its own name, so it is unique only within its
// policy: the seed key is the policy and the number.
const attachments = defineSeed(PolicyAttachment, {
  env: ['dev', 'test'],
  externalId: ['policy', 'sort_no'],
  records: [
    {
      title: '住宿标准表',
      label: '附件1',
      policy: 'FIN-001',
      sort_no: 1,
      body_md: LODGING_TABLE,
      ...textStats(LODGING_TABLE),
      has_images: false,
      ...originalOf('travel-attachment-1.txt', `${T} 附件1 住宿标准表（合成示例原件）.txt`),
    },
    {
      // A form people fill in: only the original, no text for the AI; its
      // signature area is a picture a person has yet to look at.
      title: '出差审批单',
      label: '附件2',
      policy: 'FIN-001',
      sort_no: 2,
      ...textStats(undefined),
      has_images: true,
      images_need_review: true,
      ...originalOf('travel-attachment-2.txt', `${T} 附件2 出差审批单（合成示例原件）.txt`),
    },
    {
      title: '合同台账',
      label: '附件1',
      policy: 'CMP-005',
      sort_no: 1,
      body_md: CONTRACT_LEDGER,
      ...textStats(CONTRACT_LEDGER),
      has_images: false,
      ...originalOf('contract-attachment-1.txt', `${C} 附件1 合同台账（合成示例原件）.txt`),
    },
    {
      title: '利益冲突申报表',
      label: '附件1',
      policy: 'CMP-004',
      sort_no: 1,
      ...textStats(undefined),
      has_images: false,
      ...originalOf('gifts-attachment-1.txt', `${G} 附件1 利益冲突申报表（合成示例原件）.txt`),
    },
  ],
});

// The library's attachments: their text only, in a dataset of their own (the
// one above names seed files, which a load from source refuses).
const libraryAttachments = defineSeed(PolicyAttachment, {
  env: ['dev'],
  externalId: ['policy', 'sort_no'],
  records: LIBRARY_POLICIES.flatMap((p) =>
    p.attachments.map((a) => ({ policy: p.key, title: a.title, label: a.label, sort_no: a.sort_no, ...(a.body_md ? { body_md: a.body_md } : {}), ...textStats(a.body_md), has_images: false })),
  ),
});

// ── 制度意见 ───────────────────────────────────────────────────────────────
// Two opinions on the travel policy, as a diagnosis run would file them
// (brightrule#48, #57). 大类 is written out; the intake hook derives the same. Written by hand — the 「AI 诊断」 action does not diagnose
// yet — and marked so in `run_info`. The quotes are the seeded article text.
const DIAGNOSIS_BATCH = 'seed-20261126';
const suggestions = defineSeed(PolicySuggestion, {
  env: ['dev', 'test'],
  externalId: ['policy', 'article'],
  records: [
    {
      policy: 'FIN-001',
      source: 'ai_diagnosis',
      category_group: 'defect',
      category: 'ambiguity',
      severity: 'medium',
      article: '第十一条',
      quote: ARTICLES.find(([p, no]) => p === T && no === '第十一条')![3],
      finding: '「单日不超过 150 元」没有说明是否包含往返机场、火车站的网约车费用，报销时容易各自理解。',
      suggestion: '写明上限是否包含往返机场、火车站的费用；不包含的，单列标准或写明按实报销。',
      status: 'open',
      batch_id: DIAGNOSIS_BATCH,
      diagnosed_at: '2026-11-26T09:00:00.000Z',
      run_info: { source: 'seed', note: '合成示例，非 AI 生成' },
    },
    {
      policy: 'FIN-001',
      source: 'ai_diagnosis',
      category_group: 'defect',
      category: 'cross_policy_conflict',
      severity: 'low',
      article: '第八条',
      quote: ARTICLES.find(([p, no]) => p === T && no === '第八条')![3],
      finding: '「按实际出差天数计算」没有说明出发、返回当天是否计入；出差天数的口径应与《考勤与休假管理制度》的考勤记录一致。',
      suggestion: '写明出发、返回当天的计算方法，并注明以考勤记录的出差天数为准。',
      related_policy: 'HR-002',
      status: 'discussing',
      batch_id: DIAGNOSIS_BATCH,
      diagnosed_at: '2026-11-26T09:00:00.000Z',
      run_info: { source: 'seed', note: '合成示例，非 AI 生成' },
    },
  ],
});

export const BrightRuleSeedData = [businessUnits, policies, policyOriginals, attachments, libraryPolicies, libraryAttachments, suggestions];
