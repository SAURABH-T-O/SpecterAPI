jest.mock('../src/config/env', () => ({
  API_KEY_PEPPER: 'pepper-for-unit-test-0123456789-abcdef',
  BCRYPT_SALT_ROUNDS: 10,
}));

const { createKey, hashKey } = require('../src/utils/keys');
const { z } = require('zod');

test('generated API key is recognizable, random, and HMAC hashed', () => {
  const a = createKey();
  const b = createKey();
  expect(a.secret).toMatch(/^sp_live_/);
  expect(a.hash).toBe(hashKey(a.secret));
  expect(a.hash).not.toBe(a.secret);
  expect(a.secret).not.toBe(b.secret);
});

test('strict ingestion-style schemas reject unexpected fields', () => {
  const schema = z
    .object({
      method: z.string(),
      path: z.string(),
    })
    .strict();

  expect(schema.safeParse({ method: 'GET', path: '/x' }).success).toBe(true);
  expect(
    schema.safeParse({ method: 'GET', path: '/x', authorization: 'secret' }).success
  ).toBe(false);
});
