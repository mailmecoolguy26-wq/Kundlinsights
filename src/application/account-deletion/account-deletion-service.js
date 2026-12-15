'use strict';

const crypto = require('node:crypto');
const { repositoryError } = require('../../persistence/contracts');
const { verifiedPrincipal } = require('../../security/auth');

const RETAINED_CATEGORIES = Object.freeze([
  'PAYMENT_TRANSACTION_RECORDS',
  'PURCHASE_AND_SUBSCRIPTION_RECORDS',
  'PAYMENT_EVENT_AUDIT_RECORDS',
]);

function fail(code) { throw repositoryError(code); }
function recent(principal, now, maximumAgeSeconds) {
  const issuedAt = principal.claims && principal.claims.issuedAt;
  const nowSeconds = Math.floor(new Date(now).getTime() / 1000);
  if (!Number.isSafeInteger(issuedAt) || !Number.isSafeInteger(nowSeconds) || issuedAt > nowSeconds + 60 || nowSeconds - issuedAt > maximumAgeSeconds) fail('RECENT_AUTHENTICATION_REQUIRED');
}

class AccountDeletionService {
  constructor({ repository, identityProvider, idGenerator, clock, maximumAuthenticationAgeSeconds = 600 } = {}) {
    if (!repository || typeof repository.prepare !== 'function' || typeof repository.complete !== 'function') fail('INVALID_ACCOUNT_DELETION_REPOSITORY');
    if (!identityProvider || typeof identityProvider.deleteUser !== 'function') fail('INVALID_IDENTITY_DELETION_PROVIDER');
    if (typeof idGenerator !== 'function' || typeof clock !== 'function' || !Number.isInteger(maximumAuthenticationAgeSeconds) || maximumAuthenticationAgeSeconds < 60 || maximumAuthenticationAgeSeconds > 1800) fail('INVALID_ACCOUNT_DELETION_SERVICE');
    this.repository = repository; this.identityProvider = identityProvider; this.idGenerator = idGenerator; this.clock = clock; this.maximumAuthenticationAgeSeconds = maximumAuthenticationAgeSeconds;
  }

  async deleteAccount({ principal, confirmation } = {}) {
    const authenticated = verifiedPrincipal(principal);
    if (authenticated.isAnonymous) fail('ANONYMOUS_AUTH_NOT_ALLOWED');
    if (confirmation !== 'DELETE') fail('ACCOUNT_DELETION_CONFIRMATION_REQUIRED');
    const requestedAt = this.clock();
    recent(authenticated, requestedAt, this.maximumAuthenticationAgeSeconds);
    const digest = crypto.createHash('sha256').update(authenticated.subject, 'utf8').digest('hex');
    const prepared = await this.repository.prepare({ principal: authenticated, requestId: this.idGenerator(), authSubjectDigest: digest, requestedAt });
    try { await this.identityProvider.deleteUser(authenticated.subject); }
    catch (error) {
      const failure = repositoryError('ACCOUNT_DELETION_IDENTITY_PENDING');
      failure.cause = error;
      throw failure;
    }
    const completed = await this.repository.complete({ principal: authenticated, completedAt: this.clock() });
    return Object.freeze({ requestId: completed.requestId || prepared.requestId, status: 'COMPLETED', retainedDataCategories: RETAINED_CATEGORIES });
  }
}

module.exports = { AccountDeletionService, RETAINED_CATEGORIES };
