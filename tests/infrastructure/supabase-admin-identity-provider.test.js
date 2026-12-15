'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { SupabaseAdminIdentityProvider } = require('../../src/infrastructure/auth/supabase-admin-identity-provider');

test('deletes exactly one encoded Supabase subject and treats provider 404 as idempotent', async () => {
  const calls = [];
  const provider = new SupabaseAdminIdentityProvider({ baseUrl: 'https://project.supabase.co/auth/v1', serviceRoleKey: 'server-only', fetchImpl: async (url, options) => { calls.push({ url, options }); return { status: 404, ok: false }; } });
  await provider.deleteUser('subject-1');
  assert.equal(calls[0].url, 'https://project.supabase.co/auth/v1/admin/users/subject-1'); assert.equal(calls[0].options.method, 'DELETE');
  await assert.rejects(provider.deleteUser('../all'), (error) => error.code === 'INVALID_AUTH_SUBJECT');
});

test('normalizes provider failures without exposing response bodies', async () => {
  const provider = new SupabaseAdminIdentityProvider({ baseUrl: 'https://project.supabase.co/auth/v1', serviceRoleKey: 'server-only', fetchImpl: async () => ({ status: 503, ok: false }) });
  await assert.rejects(provider.deleteUser('subject-1'), (error) => error.code === 'IDENTITY_PROVIDER_RETRYABLE' && error.message === '');
});
