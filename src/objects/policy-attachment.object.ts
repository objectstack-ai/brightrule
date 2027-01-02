import { ObjectSchema, Field } from '@objectstack/spec/data';

/**
 * 制度附件 — one attachment (附件N / 附表N) of a policy, the policy's only
 * child (brightrule#45). The body is not here: it is the policy's own
 * `body_md` (see policy.object.ts).
 *
 * There is no attachment class: the source files do not classify their
 * attachments, and an attachment is not always a table. Its redacted Markdown
 * (`body_md`), when it has text, is read together with the policy's body.
 *
 * As for the body, the original lives ONLY in `original_file`.
 *
 * `title` is the attachment's own name as the source writes it (「本集团内训师
 * 申报表」), and `label` its own number (「附表1」). Neither repeats the policy
 * name: the master-detail link already says whose it is, and a title that
 * begins with the policy name makes a search by that name hit the attachment,
 * not the body.
 */
export const PolicyAttachment = ObjectSchema.create({
  name: 'brightrule_policy_attachment',
  sharingModel: 'controlled_by_parent',
  label: '制度附件',
  pluralLabel: '制度附件',
  icon: 'paperclip',
  nameField: 'title',
  description: '制度的附件（附件N、附表N），与正文一起读',

  // Quick search matches the title only: an attachment's text can be long.
  searchableFields: ['title'],

  fieldGroups: [
    { key: 'basic', label: '附件信息' },
    { key: 'content', label: '附件正文' },
  ],

  fields: {
    title: Field.text({
      label: '标题',
      required: true,
      maxLength: 200,
      group: 'basic',
      description: '附件自己的名称，不带制度名',
    }),
    policy: Field.masterDetail('brightrule_policy', {
      label: '所属制度',
      required: true,
      group: 'basic',
      deleteBehavior: 'cascade',
    }),
    label: Field.text({
      label: '编号',
      maxLength: 20,
      group: 'basic',
      description: '如「附件1」「附表2」',
    }),
    sort_no: Field.number({ label: '序号', scale: 0, min: 1, group: 'basic' }),

    body_md: Field.markdown({
      label: '附件正文',
      group: 'content',
      description: 'AI 会和制度正文一起读，请填写脱敏后的内容；只有图片的附件不填',
    }),
    has_images: Field.boolean({
      showOnCreate: false,
      label: '含图片',
      defaultValue: false,
      group: 'content',
      description: '图片里的内容 AI 读不到',
    }),
    images_need_review: Field.boolean({
      showOnCreate: false,
      label: '图片待核对',
      defaultValue: false,
      group: 'content',
      description: '图片内容需要补录成文字时勾选',
    }),

    original_file: Field.file({ label: '原件（Word / PDF）', group: 'content' }),
    has_text: Field.boolean({ hidden: true, label: '有文本', defaultValue: false }),
    text_chars: Field.number({ hidden: true, label: '字数', scale: 0, min: 0 }),
    text_tokens: Field.number({ hidden: true, label: 'Token 估算', scale: 0, min: 0 }),
    content_hash: Field.text({
      hidden: true,
      label: '内容哈希',
      maxLength: 64,
      description: '原件文件字节的 SHA-256（十六进制）；不传文件时为脱敏 Markdown 的 SHA-256，导入去重用',
    }),
  },
});
