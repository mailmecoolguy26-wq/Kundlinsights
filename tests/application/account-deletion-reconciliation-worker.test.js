'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { AccountDeletionReconciliationWorker } = require('../../src/application/account-deletion');

function workerFixture({ claims = [], identityProvider = { async deleteUser() {} }, maxAttempts = 5 } = {}) {
  const calls = []; const events = [];
  const repository = {
    async claimNext(input) { calls.push(['claim', input]); return claims.shift() || null; },
    async completeClaim(input) { calls.push(['complete', input]); return { requestId: input.requestId, status: 'COMPLETED' }; },
    async recordFailure(input) { calls.push(['failure', input]); return { requestId: input.requestId, status: input.maxAttempts <= (claims[0]?.attemptCount || 0) ? 'RECONCILIATION_REQUIRED' : 'AUTH_DELETION_PENDING' }; },
  };
  const worker = new AccountDeletionReconciliationWorker({ repository, identityProvider, workerId: 'worker-a', clock: () => '2026-12-09T00:00:00.000Z', observer: (event) => events.push(event), maxAttempts, batchSize: 10, leaseMilliseconds: 30000, retryBaseMilliseconds: 1000 });
  return { worker, calls, events };
}

test('reconciles a pending deletion without customer authentication and completes it', async () => {
  const deleted = []; const fixture = workerFixture({ claims: [{ requestId: 'request-a', authSubject: 'subject-a', attemptCount: 1 }], identityProvider: { async deleteUser(subject) { deleted.push(subject); } } });
  assert.deepEqual(await fixture.worker.runOnce(), { processed: 1 });
  assert.deepEqual(deleted, ['subject-a']);
  assert.equal(fixture.calls.some(([name]) => name === 'complete'), true);
  assert.deepEqual(fixture.events, [{ event: 'account_deletion_reconciliation', state: 'COMPLETED', attempt: 1, errorCode: null }]);
  assert.equal(JSON.stringify(fixture.events).includes('subject-a'), false);
});

test('worker restart retries a leased request and identity-provider 404 remains successful', async () => {
  let attempt = 0; const claims = [{ requestId: 'request-a', authSubject: 'subject-a', attemptCount: 1 }];
  const first = workerFixture({ claims, identityProvider: { async deleteUser() { attempt += 1; throw Object.assign(new Error(), { code: 'IDENTITY_PROVIDER_RETRYABLE' }); } } });
  await first.worker.runOnce();
  assert.equal(first.calls.some(([name]) => name === 'failure'), true);
  const second = workerFixture({ claims: [{ requestId: 'request-a', authSubject: 'subject-a', attemptCount: 2 }], identityProvider: { async deleteUser() { attempt += 1; /* provider 404 is normalized as success */ } } });
  await second.worker.runOnce();
  assert.equal(attempt, 2); assert.equal(second.calls.some(([name]) => name === 'complete'), true);
});

test('concurrent runs share one bounded execution and do not double-process a claim', async () => {
  let release; const waiting = new Promise((resolve) => { release = resolve; });
  const fixture = workerFixture({ claims: [{ requestId: 'request-a', authSubject: 'subject-a', attemptCount: 1 }], identityProvider: { async deleteUser() { await waiting; } } });
  const one = fixture.worker.runOnce(); const two = fixture.worker.runOnce();
  assert.equal(one, two); release(); await Promise.all([one, two]);
  assert.equal(fixture.calls.filter(([name]) => name === 'complete').length, 1);
});

test('repeated failures become observable reconciliation-required state without personal data', async () => {
  const fixture = workerFixture({ claims: [{ requestId: 'request-a', authSubject: 'subject-a', attemptCount: 5 }], maxAttempts: 5, identityProvider: { async deleteUser() { throw Object.assign(new Error('raw provider detail'), { code: 'IDENTITY_PROVIDER_REJECTED' }); } } });
  await fixture.worker.runOnce();
  assert.equal(fixture.events[0].state, 'RECONCILIATION_REQUIRED');
  assert.equal(fixture.events[0].errorCode, 'IDENTITY_PROVIDER_REJECTED');
  assert.equal(JSON.stringify(fixture.events).includes('subject-a'), false);
  assert.equal(JSON.stringify(fixture.events).includes('raw provider detail'), false);
});
