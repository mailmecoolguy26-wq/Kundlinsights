'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { AccountDeletionService } = require('../../src/application/account-deletion');

const principal = { provider: 'supabase', subject: 'qa-subject', isAnonymous: false, claims: { issuedAt: 1796256000 } };
function fixture({ identity } = {}) {
  const calls = [];
  const repository = {
    async prepare(input) { calls.push(['prepare', input]); return { requestId: 'delete-1', status: 'AUTH_DELETION_PENDING' }; },
    async complete(input) { calls.push(['complete', input]); return { requestId: 'delete-1', status: 'COMPLETED' }; },
  };
  const identityProvider = identity || { async deleteUser(subject) { calls.push(['identity', subject]); } };
  return { calls, service: new AccountDeletionService({ repository, identityProvider, idGenerator: () => 'delete-1', clock: () => '2026-12-03T00:00:00.000Z' }) };
}

test('deletes only after exact confirmation and recent non-anonymous authentication', async () => {
  const { service, calls } = fixture();
  const result = await service.deleteAccount({ principal, confirmation: 'DELETE' });
  assert.equal(result.status, 'COMPLETED');
  assert.deepEqual(calls.map(([name]) => name), ['prepare', 'identity', 'complete']);
  assert.match(calls[0][1].authSubjectDigest, /^[0-9a-f]{64}$/);
  assert.equal(JSON.stringify(calls).includes(principal.subject), true);
  await assert.rejects(service.deleteAccount({ principal, confirmation: 'delete' }), (error) => error.code === 'ACCOUNT_DELETION_CONFIRMATION_REQUIRED');
  await assert.rejects(service.deleteAccount({ principal: { ...principal, isAnonymous: true }, confirmation: 'DELETE' }), (error) => error.code === 'ANONYMOUS_AUTH_NOT_ALLOWED');
  await assert.rejects(service.deleteAccount({ principal: { ...principal, claims: { issuedAt: 1 } }, confirmation: 'DELETE' }), (error) => error.code === 'RECENT_AUTHENTICATION_REQUIRED');
});

test('identity failure leaves deletion pending and a retry resumes idempotently', async () => {
  let attempts = 0;
  const { service, calls } = fixture({ identity: { async deleteUser() { attempts += 1; if (attempts === 1) throw Object.assign(new Error(), { code: 'IDENTITY_PROVIDER_RETRYABLE' }); calls.push(['identity', 'retry']); } } });
  await assert.rejects(service.deleteAccount({ principal, confirmation: 'DELETE' }), (error) => error.code === 'ACCOUNT_DELETION_IDENTITY_PENDING');
  assert.deepEqual(calls.map(([name]) => name), ['prepare']);
  const result = await service.deleteAccount({ principal, confirmation: 'DELETE' });
  assert.equal(result.status, 'COMPLETED');
  assert.deepEqual(calls.map(([name]) => name), ['prepare', 'prepare', 'identity', 'complete']);
});

test('concurrent retries remain bounded by the repository idempotency contract', async () => {
  const { service } = fixture();
  const results = await Promise.all([service.deleteAccount({ principal, confirmation: 'DELETE' }), service.deleteAccount({ principal, confirmation: 'DELETE' })]);
  assert.deepEqual(results.map((result) => result.requestId), ['delete-1', 'delete-1']);
});

test('identity deletion followed by completion failure remains durably pending for reconciliation', async () => {
  const calls = [];
  const repository = { async prepare() { calls.push('prepare'); return { requestId: 'delete-1', status: 'AUTH_DELETION_PENDING' }; }, async complete() { calls.push('complete'); throw Object.assign(new Error(), { code: 'COMPLETE_ACCOUNT_DELETION_FAILED' }); } };
  const service = new AccountDeletionService({ repository, identityProvider: { async deleteUser() { calls.push('identity'); } }, idGenerator: () => 'delete-1', clock: () => '2026-12-03T00:00:00.000Z' });
  await assert.rejects(service.deleteAccount({ principal, confirmation: 'DELETE' }), (error) => error.code === 'COMPLETE_ACCOUNT_DELETION_FAILED');
  assert.deepEqual(calls, ['prepare', 'identity', 'complete']);
});
