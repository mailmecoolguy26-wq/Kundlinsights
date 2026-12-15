'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { publicAccountDeletionPage } = require('../../src/api/public-account-deletion-page');

test('public page uses user OTP and the authenticated self-deletion endpoint only', () => {
  const page = publicAccountDeletionPage({ supabaseUrl: 'https://project.supabase.co', supabaseAnonKey: 'public-anon-key' });
  assert.match(page, /\/auth\/v1/); assert.match(page, /\/v1\/me/); assert.match(page, /Type DELETE/); assert.match(page, /not automatically cancelled/);
  assert.doesNotMatch(page, /service_role|admin\/users|birth date|coordinates/i);
});
