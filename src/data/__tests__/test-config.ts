import config from '../../../objectstack.config';

/**
 * The app as a test boots it: only the datasets that declare the `test`
 * environment. `bootStack` always boots as development, so without this every
 * test would also load the dev-only demo library (some ninety full policies,
 * cut into clauses while the test already runs).
 */
export default {
  ...config,
  data: (config.data ?? []).filter((d) => (d.env as string[] | undefined)?.includes('test') ?? true),
} as typeof config;
