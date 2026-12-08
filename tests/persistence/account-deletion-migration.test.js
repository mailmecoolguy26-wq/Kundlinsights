'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migration = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/20261203000000_account_deletion.sql'), 'utf8');

test('deletion migration removes personal data while retaining bounded financial records', () => {
  for (const table of ['birth_profiles','reading_records','career_events','life_events','tara_conversations','profile_entitlements','entitlements','tarot_readings','user_key_envelopes']) assert.match(migration, new RegExp(`delete from app\\.${table}`));
  for (const table of ['payment_transactions','purchase_records','subscription_records','payment_events','provider_payment_orders']) assert.doesNotMatch(migration, new RegExp(`delete from app\\.${table}`));
  assert.match(migration, /update app\.users set status='deletion_pending'/); assert.match(migration, /require_active_account_write/); assert.match(migration, /security\.current_auth_subject\(\)/);
});

test('one user-scoped purge covers every owned profile and payment workers cannot recreate personal state', () => {
  assert.match(migration, /delete from app\.birth_profiles where user_id=account_id/);
  assert.match(migration, /delete from app\.reading_records where user_id=account_id/);
  assert.match(migration, /'entitlements','reading_records','profile_entitlements'/);
  assert.match(migration, /before insert or update/);
  assert.match(migration, /account_status is distinct from 'active'/);
});

test('shared KMS keys and credentials are absent from deletion SQL', () => {
  assert.doesNotMatch(migration, /delete.*kms|service_role|access[_ -]?token|refresh[_ -]?token/i);
});

test('worker reconciliation is leased, skip-locked, bounded, and unavailable to app_runtime', () => {
  assert.match(migration, /for update skip locked limit 1/i);
  assert.match(migration, /lease_owner/); assert.match(migration, /lease_expires_at/); assert.match(migration, /attempt_count < p_max_attempts/);
  assert.match(migration, /RECONCILIATION_REQUIRED/);
  assert.match(migration, /grant execute on function app\.claim_account_deletion_reconciliation[\s\S]*to app_worker/i);
  assert.doesNotMatch(migration, /grant execute on function app\.claim_account_deletion_reconciliation[^;]*to app_runtime/i);
  assert.doesNotMatch(migration, /grant select \([^)]*auth_subject[,)]/i);
  assert.match(migration, /set status='COMPLETED',auth_subject=null/);
  assert.match(migration, /lease_expires_at > p_failed_at/);
});

test('payment records remain operable while personal-data recreation stays blocked during reconciliation', () => {
  for (const table of ['payment_transactions','purchase_records','subscription_records','payment_events','provider_payment_orders']) assert.doesNotMatch(migration, new RegExp(`account_active_write_guard[^;]*app\\.${table}`));
  assert.match(migration, /status in \('deletion_pending','deleted'\)/);
  assert.match(migration, /account_status is distinct from 'active'/);
});
