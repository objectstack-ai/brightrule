import * as UI from '@objectstack/spec/ui';
import { PolicySuggestion } from '../objects/policy-suggestion.object.js';

// 制度意见 (brightrule#57; was 「AI 建议」, #48). Opened from 「制度维护」, so its
// readers are the policy administrators. It opens on 「未处理」, the work still
// to do; closed opinions (已采纳 / 不采纳 / 重复) are looked up now and then, in
// 「全部意见」. The lists leave out the excerpt and the proposed wording: a grid cell is no place to read them.
const policySuggestionViews: UI.View = {
  object: PolicySuggestion.name,
  list: {
    label: '未处理',
    type: 'grid',
    columns: [
      { field: 'suggestion_no' },
      { field: 'policy' },
      { field: 'article' },
      { field: 'finding' },
      { field: 'category' },
      { field: 'severity' },
      { field: 'status' },
      { field: 'assignee' },
      { field: 'created_at' },
    ],
    filter: [{ field: 'status', operator: 'in', value: ['open', 'discussing'] }],
    sort: [{ field: 'created_at', order: 'desc' }],
  },
  listViews: {
    everything: {
      label: '全部意见',
      type: 'grid',
      columns: [
        { field: 'suggestion_no' },
        { field: 'policy' },
        { field: 'source' },
        { field: 'category_group' },
        { field: 'category' },
        { field: 'severity' },
        { field: 'article' },
        { field: 'finding' },
        { field: 'status' },
        { field: 'assignee' },
        { field: 'created_at' },
      ],
      sort: [{ field: 'created_at', order: 'desc' }],
    },
  },
};

export default policySuggestionViews;
