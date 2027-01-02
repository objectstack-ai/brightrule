/**
 * The demo library beyond the ten policies written out in seed-articles.ts:
 * ninety policies and three 限定范围 ones, of the group, three subsidiaries
 * and a branch. The demo seed (src/data/seed.ts) loads them and the
 * evaluation corpus (scripts/eval/corpus/core-zh.ts) reads the same list, so
 * what the evaluation measures is what the demo holds.
 */
import { buildPolicy, type BuiltPolicy } from './build-policy.js';
import { DERIVED_DEFS } from './derived-zh.js';
import { LONG_DEFS } from './long-zh.js';
import { MORE_DEFS } from './more-zh.js';
import { SHORT_DEFS } from './short-zh.js';

export const LIBRARY: BuiltPolicy[] = [...SHORT_DEFS, ...LONG_DEFS, ...DERIVED_DEFS, ...MORE_DEFS].map(buildPolicy);
