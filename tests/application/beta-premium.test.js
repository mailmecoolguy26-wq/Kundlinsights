'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CareerAccessResolver, ProfilePremiumAccessResolver } = require('../../src/application/readings');
const { loadBetaPremiumConfig } = require('../../src/runtime/beta-premium-config');
const userId = '11111111-1111-4111-8111-111111111111';
const birthProfileId = '22222222-2222-4222-8222-222222222222';
const otherProfile = '33333333-3333-4333-8333-333333333333';
const startsAt = '2026-12-01T00:00:00.000Z';
const env = { BETA_PREMIUM_ENABLED: 'true', RAILWAY_ENVIRONMENT_NAME: 'staging', SUPABASE_AUTH_ISSUER: 'https://rdnqlqcagmrszuldjene.supabase.co/auth/v1', BETA_PREMIUM_GRANTS_JSON: JSON.stringify([{ userId, birthProfileId, startsAt }]) };
const repos = { birthProfiles: { getBirthProfile: async (id) => ({ id, userId }) }, subscriptions: { listForUser: async () => [] }, entitlements: { listActiveEntitlementsForUser: async () => [] } };
const input = (at, profile = birthProfileId, user = userId) => ({ repositories: repos, userId: user, birthProfileId: profile, at });

test('grant is owned, profile scoped, non-consuming and expires exactly after 14 days', async () => {
  const resolver = new CareerAccessResolver({ betaPremiumGrants: loadBetaPremiumConfig(env) });
  const profileResolver = new ProfilePremiumAccessResolver({ careerAccessResolver: resolver });
  const access = await profileResolver.resolveForProfile(input(startsAt));
  assert.equal(access.eligible, true); assert.equal(access.mode, 'BETA_PREMIUM'); assert.equal(access.consuming, false); assert.equal(access.sourceId, null); assert.equal(access.validUntil, '2026-12-15T00:00:00.000Z');
  assert.equal((await resolver.resolveForProfile(input('2026-11-30T23:59:59.999Z'))).eligible, false);
  assert.equal((await resolver.resolveForProfile(input('2026-12-14T23:59:59.999Z'))).eligible, true);
  assert.equal((await resolver.resolveForProfile(input('2026-12-15T00:00:00.000Z'))).eligible, false);
  assert.equal((await resolver.resolveForProfile(input(startsAt, otherProfile))).eligible, false);
  await assert.rejects(resolver.resolveForProfile(input(startsAt, birthProfileId, otherProfile)), { code: 'NOT_FOUND_OR_FORBIDDEN' });
  assert.equal((await resolver.resolveForProfile({ ...input(startsAt), repositories: { ...repos, birthProfiles: undefined } })).eligible, false);
});
test('removing a grant revokes it in the newly configured runtime', async () => {
  const resolver = new CareerAccessResolver({ betaPremiumGrants: loadBetaPremiumConfig({ ...env, BETA_PREMIUM_GRANTS_JSON: '[]' }) });
  assert.equal((await resolver.resolveForProfile(input(startsAt))).eligible, false);
});
test('disabled by default and fails closed outside the named staging project', () => {
  assert.deepEqual(loadBetaPremiumConfig({}), []);
  assert.deepEqual(loadBetaPremiumConfig({ ...env, BETA_PREMIUM_ENABLED: 'false' }), []);
  for (const bad of [{ RAILWAY_ENVIRONMENT_NAME: 'production' }, { SUPABASE_AUTH_ISSUER: 'https://production.supabase.co/auth/v1' }, { BETA_PREMIUM_GRANTS_JSON: 'bad' }]) assert.throws(() => loadBetaPremiumConfig({ ...env, ...bad }), { code: 'INVALID_BETA_PREMIUM_CONFIG' });
});
