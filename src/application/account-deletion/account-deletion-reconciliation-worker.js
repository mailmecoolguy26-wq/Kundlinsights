'use strict';

const { repositoryError } = require('../../persistence/contracts');

function fail(code) { throw repositoryError(code); }
function safeCode(error) {
  return error && ['IDENTITY_PROVIDER_RETRYABLE', 'IDENTITY_PROVIDER_REJECTED', 'COMPLETE_ACCOUNT_DELETION_FAILED'].includes(error.code)
    ? error.code
    : 'ACCOUNT_DELETION_RECONCILIATION_FAILED';
}

class AccountDeletionReconciliationWorker {
  constructor({ repository, identityProvider, workerId, clock, observer = () => {}, maxAttempts = 5, batchSize = 10, leaseMilliseconds = 30000, retryBaseMilliseconds = 60000 } = {}) {
    if (!repository || typeof repository.claimNext !== 'function' || typeof repository.completeClaim !== 'function' || typeof repository.recordFailure !== 'function') fail('INVALID_ACCOUNT_DELETION_RECONCILIATION_REPOSITORY');
    if (!identityProvider || typeof identityProvider.deleteUser !== 'function' || typeof workerId !== 'string' || !workerId || typeof clock !== 'function' || typeof observer !== 'function') fail('INVALID_ACCOUNT_DELETION_RECONCILIATION_WORKER');
    if (![maxAttempts, batchSize, leaseMilliseconds, retryBaseMilliseconds].every(Number.isSafeInteger) || maxAttempts < 1 || maxAttempts > 20 || batchSize < 1 || batchSize > 100 || leaseMilliseconds < 5000 || retryBaseMilliseconds < 1000) fail('INVALID_ACCOUNT_DELETION_RECONCILIATION_WORKER');
    Object.assign(this, { repository, identityProvider, workerId, clock, observer, maxAttempts, batchSize, leaseMilliseconds, retryBaseMilliseconds });
    this.running = null;
  }

  runOnce() {
    if (this.running) return this.running;
    this.running = this._run().finally(() => { this.running = null; });
    return this.running;
  }

  _observe(entry) { try { this.observer(Object.freeze(entry)); } catch (_) { /* diagnostics must never change deletion state */ } }

  async _run() {
    let processed = 0;
    for (; processed < this.batchSize; processed += 1) {
      const claimedAt = this.clock();
      const leaseExpiresAt = new Date(Date.parse(claimedAt) + this.leaseMilliseconds).toISOString();
      const claim = await this.repository.claimNext({ workerId: this.workerId, claimedAt, leaseExpiresAt, maxAttempts: this.maxAttempts });
      if (!claim) break;
      try {
        await this.identityProvider.deleteUser(claim.authSubject);
        await this.repository.completeClaim({ requestId: claim.requestId, workerId: this.workerId, completedAt: this.clock() });
        this._observe({ event: 'account_deletion_reconciliation', state: 'COMPLETED', attempt: claim.attemptCount, errorCode: null });
      } catch (error) {
        const errorCode = safeCode(error);
        const failedAt = this.clock();
        const delay = this.retryBaseMilliseconds * Math.min(2 ** Math.max(0, claim.attemptCount - 1), 16);
        const retryAt = new Date(Date.parse(failedAt) + delay).toISOString();
        await this.repository.recordFailure({ requestId: claim.requestId, workerId: this.workerId, failedAt, retryAt, errorCode, maxAttempts: this.maxAttempts });
        this._observe({ event: 'account_deletion_reconciliation', state: claim.attemptCount >= this.maxAttempts ? 'RECONCILIATION_REQUIRED' : 'RETRY_SCHEDULED', attempt: claim.attemptCount, errorCode });
      }
    }
    return Object.freeze({ processed });
  }
}

module.exports = { AccountDeletionReconciliationWorker, safeCode };
