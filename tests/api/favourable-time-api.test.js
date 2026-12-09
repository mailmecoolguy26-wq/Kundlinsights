'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApi } = require('../../src/api');
const { createTestOnlyAuthVerifier } = require('../../src/api/test-only-auth-verifier');

test('Favourable Time API requires authentication and forwards only authenticated profile scope', async () => {
  const principal = { provider: 'supabase', subject: 'subject-a', isAnonymous: false };
  const calls = [];
  const app = createApi({
    authVerifier: createTestOnlyAuthVerifier({ a: principal }),
    userResolver: { resolve: async () => ({ id: 'user-a', status: 'active' }) },
    birthProfileService: { create: async () => null, list: async () => [], get: async () => null },
    secureReadingService: {},
    favourableTimeService: { get: async (input) => { calls.push(input); if (input.birthProfileId === 'foreign') { const error = new Error('NOT_FOUND_OR_FORBIDDEN'); error.code = error.message; throw error; } return { contractVersion: 'favourable-time-v1', domains: [] }; } },
    requestIdGenerator: () => 'favourable-request',
  });
  assert.equal((await app.inject('/v1/birth-profiles/profile-a/favourable-time')).statusCode, 401);
  const response = await app.inject({ url: '/v1/birth-profiles/profile-a/favourable-time', headers: { authorization: 'Bearer a' } });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().favourableTime.contractVersion, 'favourable-time-v1');
  assert.equal(calls[0].birthProfileId, 'profile-a');
  assert.equal(calls[0].principal.subject, 'subject-a');
  const forbidden = await app.inject({ url: '/v1/birth-profiles/foreign/favourable-time', headers: { authorization: 'Bearer a' } });
  assert.equal(forbidden.statusCode, 404);
  assert.equal(JSON.stringify(forbidden.json()).includes('foreign'), false);
  await app.close();
});
