# Account Deletion and Retention Runbook

## Customer paths

- In app: Profile → Delete Account → consequences confirmation → type `DELETE`.
- Public: `[OWNER INPUT REQUIRED: HTTPS API origin]/account-deletion`; the user verifies their own email/phone OTP before deletion.

Both paths call the same authenticated `DELETE /v1/me` contract. The public page never uses an admin credential and keeps its short-lived access token in memory only.

## Deletion order and failure recovery

1. Require a non-anonymous Supabase principal, exact confirmation and a token issued within 10 minutes.
2. Lock the app user, mark it `deletion_pending` and create a non-PII deletion lifecycle record.
3. In one PostgreSQL transaction delete personal profiles, encrypted key envelopes, readings, domain/life-event data, conversations, notifications, devices, Tarot data and entitlements.
4. Clear profile references and personal provider metadata from retained financial records.
5. Delete the matching Supabase Auth identity with the server-side service-role API.
6. Mark the app tombstone and deletion request complete.

If PostgreSQL preparation fails, the transaction rolls back and the Auth identity is not deleted. If Auth deletion fails, the user remains `deletion_pending`; active-account write guards prevent recreation and a retry resumes safely. A provider 404 is treated as an idempotent Auth deletion. If finalization fails after Auth deletion, a retry with a still-valid token can resume; operational support must monitor `ACCOUNT_DELETION_IDENTITY_PENDING` without logging identity data.

## Retained categories

The implementation retains only payment transactions, purchase/subscription records, provider order records and payment-event audit records linked to an internal user tombstone. Profile links and personal provider metadata are cleared. Exact retention periods must be approved and documented before launch:

- Tax/accounting: `[OWNER INPUT REQUIRED: period and legal basis]`
- Chargeback/dispute: `[OWNER INPUT REQUIRED: period and legal basis]`
- Fraud/security audit: `[OWNER INPUT REQUIRED: period and legal basis]`

Payment webhooks may update retained financial state, but active-account database guards prevent them from recreating personalized entitlements or data after deletion starts.

## Encryption keys

Per-user encrypted data and the user key envelope are deleted. Shared AWS KMS keys must not be deleted because they protect multiple users. Historical shared KMS keys remain governed by the platform key-retention policy.

## Required deployment setup

- Apply `20261203000000_account_deletion.sql` after a staging migration rehearsal and backup/restore check.
- Set backend `SUPABASE_SERVICE_ROLE_KEY` and public `SUPABASE_ANON_KEY` as Railway secrets/config; never expose the service-role key to Flutter or the public page.
- Build Flutter with HTTPS `PRIVACY_POLICY_URL`, `TERMS_OF_SERVICE_URL` and `ACCOUNT_DELETION_URL`.
- Publish final counsel-approved Privacy Policy and Terms pages.
- Verify Google Play’s account-deletion URL and Apple account-deletion review flow on real release builds.
