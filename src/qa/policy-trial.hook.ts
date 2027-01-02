import { defineHook, type HookContext } from '@objectstack/spec/data';

/**
 * 试行 follows the title (brightrule#52).
 *
 * A policy is a trial one (`is_trial`) when its title says so: it contains
 * 「试行」 or 「暂行」, as in 「……管理办法（试行）」 or 「……暂行规定」.
 *
 * - On insert the flag is set from the title, whatever the payload says.
 * - An update that changes the title re-derives it: taking 「试行」 out of the
 *   title turns the flag off.
 * - An update that leaves the title as it was — not in the payload, or the
 *   same text a form sends back — does not touch the flag, so a maintainer's
 *   correction stands until the title next changes.
 * - An external rule (制度层级 national / provincial / city) is never a trial:
 *   inserting one, or setting one of those levels, clears the flag, whatever
 *   its title says (docs/external-regulations.md).
 *
 * The handler names nothing outside itself (its pattern is written inline),
 * so `os build` lowers it to a metadata-only body.
 */
export const PolicyTrialHook = defineHook({
  name: 'brightrule_policy_trial',
  object: 'brightrule_policy',
  events: ['beforeInsert', 'beforeUpdate'],
  handler: async (ctx: HookContext) => {
    // The write payload: `ctx.input` itself in a lowered body, `ctx.input.data`
    // for a bundled handler. A policy has no field named `data`.
    const input = ctx.input as Record<string, unknown> | undefined;
    const nested = input?.data;
    const data = (nested && typeof nested === 'object' && !Array.isArray(nested) ? nested : input) as
      | Record<string, unknown>
      | undefined;
    if (!data) return;
    const previous = ctx.previous as Record<string, unknown> | undefined;
    // An external rule (a national, provincial or city level) is never a
    // trial policy: 「暂行」 in a law's name (工资支付暂行规定) says nothing
    // about a trial period. Setting such a level clears the flag.
    const level = 'policy_level' in data ? data.policy_level : previous?.policy_level;
    if (level === 'national_rule' || level === 'provincial_rule' || level === 'municipal_rule') {
      data.is_trial = false;
      return;
    }
    if (!('title' in data)) return;
    const title = data.title;
    if (typeof title !== 'string') return; // the field's own required check answers a missing title
    if (previous && previous.title === title) return;
    data.is_trial = /试行|暂行/.test(title);
  },
});
