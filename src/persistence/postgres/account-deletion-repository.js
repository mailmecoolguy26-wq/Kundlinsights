'use strict';

const { repositoryError } = require('../contracts');

function fail(code) { throw repositoryError(code); }
function row(result, fallback) {
  const value = result && result.rows && result.rows[0];
  if (!value || typeof value.request_id !== 'string' || typeof value.deletion_status !== 'string') fail(fallback);
  return Object.freeze({ requestId: value.request_id, status: value.deletion_status });
}

class PostgresAccountDeletionRepository {
  constructor({ transactionExecutor, db = null } = {}) {
    if (!transactionExecutor || typeof transactionExecutor.execute !== 'function') fail('INVALID_ACCOUNT_DELETION_REPOSITORY');
    if (db !== null && (!db || typeof db.connect !== 'function')) fail('INVALID_ACCOUNT_DELETION_REPOSITORY');
    this.transactionExecutor = transactionExecutor;
    this.db = db;
  }
  prepare({ principal, requestId, authSubjectDigest, requestedAt } = {}) {
    return this.transactionExecutor.execute({ principal, role: 'app_runtime', operation: async ({ db }) => row(await db.query('select * from app.prepare_current_account_deletion($1,$2,$3,$4)', [requestId, principal.subject, authSubjectDigest, requestedAt]), 'PREPARE_ACCOUNT_DELETION_FAILED') });
  }
  complete({ principal, completedAt } = {}) {
    return this.transactionExecutor.execute({ principal, role: 'app_runtime', operation: async ({ db }) => row(await db.query('select * from app.complete_current_account_deletion($1)', [completedAt]), 'COMPLETE_ACCOUNT_DELETION_FAILED') });
  }
  async _workerQuery(sql, values) {
    if (!this.db) fail('ACCOUNT_DELETION_WORKER_UNAVAILABLE');
    const client = await this.db.connect();
    try { await client.query('begin'); await client.query('set local role app_worker'); const result = await client.query(sql, values); await client.query('commit'); return result; }
    catch (error) { await client.query('rollback'); throw error; }
    finally { client.release(); }
  }
  async claimNext({ workerId, claimedAt, leaseExpiresAt, maxAttempts } = {}) {
    const result = await this._workerQuery('select * from app.claim_account_deletion_reconciliation($1,$2,$3,$4)', [workerId, claimedAt, leaseExpiresAt, maxAttempts]);
    const value = result.rows && result.rows[0];
    return value ? Object.freeze({ requestId: value.request_id, authSubject: value.auth_subject, attemptCount: Number(value.attempt_count) }) : null;
  }
  async completeClaim({ requestId, workerId, completedAt } = {}) {
    return row(await this._workerQuery('select * from app.complete_account_deletion_reconciliation($1,$2,$3)', [requestId, workerId, completedAt]), 'COMPLETE_ACCOUNT_DELETION_FAILED');
  }
  async recordFailure({ requestId, workerId, failedAt, retryAt, errorCode, maxAttempts } = {}) {
    return row(await this._workerQuery('select * from app.fail_account_deletion_reconciliation($1,$2,$3,$4,$5,$6)', [requestId, workerId, failedAt, retryAt, errorCode, maxAttempts]), 'FAIL_ACCOUNT_DELETION_RECONCILIATION_FAILED');
  }
}

module.exports = { PostgresAccountDeletionRepository };
