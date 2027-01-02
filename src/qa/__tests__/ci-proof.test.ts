import { expect, it } from 'vitest';

// Fails on purpose, to show that CI turns red. The next commit removes it.
it('fails on purpose', () => {
  expect('a failing test').toBe('a red CI run');
});
