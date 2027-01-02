import type { VerifyStack } from '@objectstack/verify';
import type { ApiRequest } from '../policy-unit-sharing.mjs';

/** API calls as the holder of `token`, in the shape the sharing script takes. */
export const requestAs = (stack: VerifyStack, token: string): ApiRequest => (method, path, body) =>
  stack.apiAs(token, method, path, body);

/**
 * Give the platform administrator 制度管理员, which the sharing script asks of
 * whoever runs it: `manage_sharing` alone does not show them every policy.
 * Returns the way to take it back, for a test that needs them without it.
 */
export async function grantPolicyAdmin(stack: VerifyStack, admin: string): Promise<() => Promise<void>> {
  const res = await stack.apiAs(admin, 'POST', '/data/sys_user_permission_set', {
    user_id: (await stack.contextFor(admin)).userId,
    permission_set: 'brightrule_policy_admin',
  });
  const body = (await res.json()) as { id?: string };
  if (res.status !== 201 || !body.id) throw new Error(`grant 制度管理员: ${res.status} ${JSON.stringify(body)}`);
  return async () => {
    const gone = await stack.apiAs(admin, 'DELETE', `/data/sys_user_permission_set/${body.id}`);
    if (gone.status !== 200) throw new Error(`take 制度管理员 back: ${gone.status} ${await gone.text()}`);
  };
}
