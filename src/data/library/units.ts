/**
 * The Chinese units of the demo library (invented names): the group, three
 * subsidiaries and one branch. The seed creates them and the evaluation
 * corpus adds its own around them (scripts/eval/corpus/units.ts).
 */
export const G = 'DEMO-GROUP';
export const A = 'DEMO-A';
export const AE = 'DEMO-A-EAST';
export const B = 'DEMO-B';
export const C = 'DEMO-C';

export const UNIT_NAME: Record<string, string> = {
  [G]: '示例集团',
  [A]: '示例甲公司',
  [AE]: '示例甲公司华东分公司',
  [B]: '示例乙公司',
  [C]: '示例丙公司',
};
