# Staging Beta Premium operations

This feature is disabled by default. It grants a specific owned profile
non-consuming Premium access without creating a payment or subscription. It is
available only when both `RAILWAY_ENVIRONMENT_NAME` is exactly `staging` and
`SUPABASE_AUTH_ISSUER` is exactly
`https://rdnqlqcagmrszuldjene.supabase.co/auth/v1`. The Railway environment name
is normally provided by Railway. An enabled configuration with a different
environment or issuer prevents startup. Never configure grants in production.

## Identify the user and profile

Use the staging Supabase SQL editor with an appropriately authorized
administrator account. Confirm the project reference is `rdnqlqcagmrszuldjene`.
Obtain the consenting tester's authenticated Supabase user UUID through the
approved administrative workflow, then run this read-only query with the UUID
as a parameter. `app.users.id` is the internal application user ID; it is not
the Supabase authentication subject.

```sql
select u.id as application_user_id, p.id as birth_profile_id, p.status
from app.users u
join app.birth_profiles p on p.user_id = u.id
where u.auth_subject = :auth_subject and u.status = 'active';
```

Use an active profile the tester identifies and owns. Do not export birth data,
credentials, or tester identifiers into source control, chat, or public logs.
The runtime performs its own profile ownership check on every access.

## Configure Railway staging

After this code is approved and deployed to staging, set the following in the
staging service's private variable editor:

- `BETA_PREMIUM_ENABLED=true`
- `BETA_PREMIUM_GRANTS_JSON` to a JSON array such as the following, replacing
  both example UUIDs and the start time with the authorized grant details:

```json
[{"userId":"11111111-1111-4111-8111-111111111111","birthProfileId":"22222222-2222-4222-8222-222222222222","startsAt":"2026-12-01T00:00:00.000Z"}]
```

IDs must be UUIDs and `startsAt` must be canonical UTC ISO 8601 with
milliseconds. Each user/profile pair must be unique. Empty grants are `[]`.
Keep existing grants when adding a tester, and restrict access to the variable.
`SUPABASE_AUTH_ISSUER` must retain the existing staging value above.

Access starts inclusively at `startsAt` and ends exclusively exactly 14 days
later. Expiry is evaluated for each request. Subscriptions retain precedence.
Grants are read at process startup: to revoke, remove the entry (or set
`BETA_PREMIUM_ENABLED=false`) and apply the variable change and restart or
redeploy **all staging instances**. Revocation is not immediate until every
old process stops serving. Verify the replacement instances are healthy and the
profile reports ineligible; avoid initiating payment during the check. A
restart or deployment requires the applicable operational approval.
