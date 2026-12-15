# Account Deletion Reconciliation Runbook

Status: operational draft for staging certification and production launch review.

## Lifecycle

`DELETE /v1/me` first marks the internal user `deletion_pending`, persists an
`AUTH_DELETION_PENDING` request, and removes personal application data. Only
then does the server call the Supabase Admin identity API. Successful inline
completion clears the recoverable auth subject and writes the internal user
tombstone.

If identity deletion or database completion fails, the private reconciliation
worker resumes from the persisted request without customer authentication. It
uses the existing non-login `app_worker` database role. There is no public or
authenticated administrative HTTP endpoint.

## Triggering

The production runtime runs one pass after the API listener starts and then at
`ACCOUNT_DELETION_RECONCILIATION_INTERVAL_MS` (default 60 seconds). Each claim
has a database lease and uses `FOR UPDATE SKIP LOCKED`, so multiple instances
may run safely. Restarting an instance leaves expired claims available to a
new worker.

Staging must apply the migration before enabling the runtime. Validate with a
synthetic account only. Production migration and enablement require a separate
change approval; this repository task does not apply migrations.

## Failure handling

Retries use bounded exponential delay. After
`ACCOUNT_DELETION_RECONCILIATION_MAX_ATTEMPTS` (default 5), the request becomes
`RECONCILIATION_REQUIRED` and is no longer automatically claimed. Safe logs
contain only state, attempt number, and normalized error code—never auth
subject, user/profile identifiers, tokens, or provider response bodies.

An authorized operator may re-arm one reviewed request using the database
function `app.retry_account_deletion_reconciliation(request_id, retry_at)`
while operating as `app_worker`. Do not update the table directly. Record the
operational incident outside customer data and confirm the provider failure is
resolved first.

## Release gates

1. Apply and verify the migration in staging.
2. Confirm runtime server role can assume only the established application
   roles, including `app_worker`; do not use a database superuser.
3. Delete one synthetic staging account and simulate database completion
   failure after identity deletion.
4. Confirm the worker completes the tombstone after restart.
5. Confirm payment webhook reconciliation continues against retained financial
   rows while personal/profile writes remain blocked.
6. Confirm structured logs contain no customer identifiers.
7. Inspect `RECONCILIATION_REQUIRED` count and alert if non-zero.

Financial retention and dispute-handling records remain governed by
`DATA-DELETION-AND-RETENTION.md`.
