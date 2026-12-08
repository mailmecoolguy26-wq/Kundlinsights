'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApi } = require('../../src/api');
const { createTestOnlyAuthVerifier } = require('../../src/api/test-only-auth-verifier');

test('DELETE /v1/me is authenticated, forwards only the caller principal, and is not available cross-user', async () => {
  const calls = [];
  const app = createApi({
    authVerifier: createTestOnlyAuthVerifier({ a: { provider: 'supabase', subject: 'a', isAnonymous: false }, b: { provider: 'supabase', subject: 'b', isAnonymous: false } }),
    userResolver: { resolve: async () => ({ id: 'unused', status: 'active' }) }, birthProfileService: {}, secureReadingService: {},
    accountDeletionService: { async deleteAccount(input) { calls.push(input); if (input.principal.subject !== 'a') throw Object.assign(new Error(), { code: 'NOT_FOUND_OR_FORBIDDEN' }); return { requestId: 'd', status: 'COMPLETED', retainedDataCategories: [] }; } },
  });
  const own = await app.inject({ method: 'DELETE', url: '/v1/me', headers: { authorization: 'Bearer a' }, payload: { confirmation: 'DELETE', userId: 'b' } });
  assert.equal(own.statusCode, 200); assert.equal(calls[0].principal.subject, 'a'); assert.equal(calls[0].confirmation, 'DELETE'); assert.equal(Object.hasOwn(calls[0], 'userId'), false);
  const foreign = await app.inject({ method: 'DELETE', url: '/v1/me', headers: { authorization: 'Bearer b' }, payload: { confirmation: 'DELETE' } });
  assert.equal(foreign.statusCode, 404);
  const anonymous = await app.inject({ method: 'DELETE', url: '/v1/me', payload: { confirmation: 'DELETE' } });
  assert.equal(anonymous.statusCode, 401);
  await app.close();
});

test('public deletion page is unauthenticated but contains no privileged credential', async () => {
  const app = createApi({ authVerifier: { async verifyRequest() { throw new Error('must not authenticate page'); } }, userResolver: {}, birthProfileService: {}, secureReadingService: {}, publicAccountDeletionHtml: '<html>safe deletion</html>' });
  const response = await app.inject('/account-deletion');
  assert.equal(response.statusCode, 200); assert.equal(response.body, '<html>safe deletion</html>'); assert.match(response.headers['content-security-policy'], /frame-ancestors 'none'/);
  await app.close();
});

test('no public or authenticated administrative reconciliation endpoint exists', async () => {
  const app = createApi({ authVerifier: createTestOnlyAuthVerifier({ a: { provider: 'supabase', subject: 'a', isAnonymous: false } }), userResolver: { resolve: async () => ({ id: 'a', status: 'active' }) }, birthProfileService: {}, secureReadingService: {} });
  const unauthenticated = await app.inject({ method: 'POST', url: '/v1/admin/account-deletions/reconcile' });
  assert.equal(unauthenticated.statusCode, 401);
  const authenticated = await app.inject({ method: 'POST', url: '/v1/admin/account-deletions/reconcile', headers: { authorization: 'Bearer a' } });
  assert.equal(authenticated.statusCode, 404);
  await app.close();
});
