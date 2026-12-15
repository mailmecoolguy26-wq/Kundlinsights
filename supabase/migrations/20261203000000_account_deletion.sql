-- Account deletion retains only bounded payment/audit records while removing
-- customer profile, reading, conversation, notification and encryption data.

create table app.account_deletion_requests (
  id text primary key check (id <> ''),
  user_id text not null unique references app.users(id) on delete restrict,
  auth_subject text null check (auth_subject is null or auth_subject <> ''),
  auth_subject_digest char(64) not null unique check (auth_subject_digest ~ '^[0-9a-f]{64}$'),
  status text not null check (status in ('AUTH_DELETION_PENDING','RECONCILIATION_REQUIRED','COMPLETED')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz not null,
  lease_owner text null,
  lease_expires_at timestamptz null,
  last_error_code text null,
  requested_at timestamptz not null,
  updated_at timestamptz not null,
  completed_at timestamptz null
);

alter table app.account_deletion_requests enable row level security;
alter table app.account_deletion_requests force row level security;
create policy account_deletion_request_own on app.account_deletion_requests
  for select to app_runtime
  using (user_id = (select security.current_app_user_id()));
revoke all on app.account_deletion_requests from public;
grant select (id,user_id,auth_subject_digest,status,attempt_count,next_attempt_at,last_error_code,requested_at,updated_at,completed_at) on app.account_deletion_requests to app_runtime;

-- Serialize personal writes against the app.users row. Once deletion marks a
-- user non-active, new personal rows cannot race in behind the purge.
create or replace function app.require_active_account_write()
returns trigger language plpgsql security definer
set search_path = pg_catalog, app as $$
declare account_status text;
begin
  select status into account_status from app.users where id = new.user_id for key share;
  if account_status is distinct from 'active' then
    raise exception 'APP_USER_DISABLED' using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'birth_profiles','entitlements','reading_records','profile_entitlements',
    'career_events','career_event_observations','life_events','life_event_observations',
    'career_decisions','tara_conversations','device_notification_registrations',
    'notification_preferences','notification_delivery_events','user_notification_activity',
    'reading_views','career_paywall_interactions','tarot_readings','tarot_credit_grants',
    'tarot_credit_ledger'
  ] loop
    execute format('drop trigger if exists account_active_write_guard on app.%I', table_name);
    execute format('create trigger account_active_write_guard before insert or update on app.%I for each row execute function app.require_active_account_write()', table_name);
  end loop;
end $$;

-- Profile association is normally immutable. Deletion may clear it only after
-- the owning account has entered the deletion lifecycle.
create or replace function app.prevent_subscription_profile_transfer()
returns trigger language plpgsql as $$
begin
  if old.birth_profile_id is not null
     and new.birth_profile_id is distinct from old.birth_profile_id
     and not (
       new.birth_profile_id is null
       and exists (select 1 from app.users u where u.id = old.user_id and u.status in ('deletion_pending','deleted'))
     ) then
    raise exception 'subscription birth profile is immutable' using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function app.prepare_current_account_deletion(
  p_request_id text,
  p_auth_subject text,
  p_auth_subject_digest text,
  p_requested_at timestamptz
) returns table(request_id text, deletion_status text)
language plpgsql security definer
set search_path = pg_catalog, app, security as $$
declare account_id text;
declare account_status text;
begin
  if p_request_id is null or p_request_id = '' or p_auth_subject is null or p_auth_subject = ''
     or p_auth_subject_digest !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_ACCOUNT_DELETION_REQUEST';
  end if;

  select id, status into account_id, account_status
  from app.users
  where auth_subject = security.current_auth_subject()
  for update;

  if account_id is null then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  if p_auth_subject is distinct from security.current_auth_subject() then raise exception 'ACCOUNT_SUBJECT_MISMATCH'; end if;
  if account_status not in ('active','deletion_pending') then
    raise exception 'APP_USER_DISABLED';
  end if;

  if account_status = 'active' then
    update app.users set status='deletion_pending', updated_at=p_requested_at where id=account_id;
  end if;

  insert into app.account_deletion_requests(id,user_id,auth_subject,auth_subject_digest,status,attempt_count,next_attempt_at,requested_at,updated_at)
  values(p_request_id,account_id,p_auth_subject,p_auth_subject_digest,'AUTH_DELETION_PENDING',0,p_requested_at + interval '2 minutes',p_requested_at,p_requested_at)
  on conflict(user_id) do update set auth_subject=excluded.auth_subject,updated_at=excluded.updated_at
    where app.account_deletion_requests.status <> 'COMPLETED';

  delete from app.notification_delivery_events where user_id=account_id;
  delete from app.reading_views where user_id=account_id;
  delete from app.career_paywall_interactions where user_id=account_id;
  delete from app.user_notification_activity where user_id=account_id;
  delete from app.notification_preferences where user_id=account_id;
  delete from app.device_notification_registrations where user_id=account_id;

  delete from app.tarot_selection_requests where reading_id in (select id from app.tarot_readings where user_id=account_id);
  delete from app.tarot_reading_cards where reading_id in (select id from app.tarot_readings where user_id=account_id);
  delete from app.tarot_reading_decks where reading_id in (select id from app.tarot_readings where user_id=account_id);
  delete from app.tarot_credit_ledger where user_id=account_id;
  delete from app.tarot_readings where user_id=account_id;
  delete from app.tarot_credit_grants where user_id=account_id;

  delete from app.career_decisions where user_id=account_id;
  delete from app.life_event_observations where user_id=account_id;
  delete from app.life_events where user_id=account_id;
  delete from app.career_event_observations where user_id=account_id;
  delete from app.career_events where user_id=account_id;
  delete from app.tara_conversation_messages where conversation_id in (select id from app.tara_conversations where user_id=account_id);
  delete from app.tara_conversations where user_id=account_id;
  delete from app.profile_entitlements where user_id=account_id;
  delete from app.entitlements where user_id=account_id;
  delete from app.reading_records where user_id=account_id;

  update app.provider_payment_orders set birth_profile_id=null where user_id=account_id;
  update app.subscription_records set birth_profile_id=null where user_id=account_id;
  update app.payment_transactions set provider_metadata=null where user_id=account_id;

  delete from app.birth_profiles where user_id=account_id;
  delete from app.user_key_envelopes where user_id=account_id;

  return query select r.id, r.status from app.account_deletion_requests r where r.user_id=account_id;
end;
$$;

create or replace function app.complete_current_account_deletion(p_completed_at timestamptz)
returns table(request_id text, deletion_status text)
language plpgsql security definer
set search_path = pg_catalog, app, security as $$
declare account_id text;
declare subject_digest text;
begin
  select id into account_id from app.users
  where auth_subject = security.current_auth_subject() and status='deletion_pending'
  for update;
  if account_id is null then raise exception 'ACCOUNT_DELETION_NOT_PENDING'; end if;
  select auth_subject_digest into subject_digest from app.account_deletion_requests where user_id=account_id;
  update app.account_deletion_requests set status='COMPLETED',auth_subject=null,lease_owner=null,lease_expires_at=null,last_error_code=null,updated_at=p_completed_at,completed_at=p_completed_at where user_id=account_id;
  update app.users set status='deleted',auth_subject='deleted:' || subject_digest,updated_at=p_completed_at,deleted_at=p_completed_at where id=account_id;
  return query select r.id, r.status from app.account_deletion_requests r where r.user_id=account_id;
end;
$$;

create or replace function app.claim_account_deletion_reconciliation(
  p_worker_id text,
  p_claimed_at timestamptz,
  p_lease_expires_at timestamptz,
  p_max_attempts integer
) returns table(request_id text, auth_subject text, attempt_count integer)
language plpgsql security definer
set search_path = pg_catalog, app as $$
declare claimed_id text;
begin
  if p_worker_id is null or p_worker_id = '' or p_max_attempts < 1 or p_lease_expires_at <= p_claimed_at then raise exception 'INVALID_RECONCILIATION_CLAIM'; end if;
  select r.id into claimed_id from app.account_deletion_requests r
  where r.status='AUTH_DELETION_PENDING' and r.auth_subject is not null
    and r.attempt_count < p_max_attempts and r.next_attempt_at <= p_claimed_at
    and (r.lease_expires_at is null or r.lease_expires_at <= p_claimed_at)
  order by r.requested_at asc,r.id asc for update skip locked limit 1;
  if claimed_id is null then return; end if;
  update app.account_deletion_requests r set attempt_count=r.attempt_count+1,lease_owner=p_worker_id,lease_expires_at=p_lease_expires_at,updated_at=p_claimed_at where r.id=claimed_id;
  return query select r.id,r.auth_subject,r.attempt_count from app.account_deletion_requests r where r.id=claimed_id;
end;
$$;

create or replace function app.complete_account_deletion_reconciliation(p_request_id text,p_worker_id text,p_completed_at timestamptz)
returns table(request_id text,deletion_status text)
language plpgsql security definer
set search_path = pg_catalog, app as $$
declare account_id text; declare subject_digest text;
begin
  select r.user_id,r.auth_subject_digest into account_id,subject_digest from app.account_deletion_requests r
  where r.id=p_request_id and r.status='AUTH_DELETION_PENDING' and r.lease_owner=p_worker_id and r.lease_expires_at > p_completed_at for update;
  if account_id is null then raise exception 'ACCOUNT_DELETION_CLAIM_NOT_OWNED'; end if;
  update app.account_deletion_requests set status='COMPLETED',auth_subject=null,lease_owner=null,lease_expires_at=null,last_error_code=null,updated_at=p_completed_at,completed_at=p_completed_at where id=p_request_id;
  update app.users set status='deleted',auth_subject='deleted:' || subject_digest,updated_at=p_completed_at,deleted_at=p_completed_at where id=account_id and status='deletion_pending';
  return query select r.id,r.status from app.account_deletion_requests r where r.id=p_request_id;
end;
$$;

create or replace function app.fail_account_deletion_reconciliation(p_request_id text,p_worker_id text,p_failed_at timestamptz,p_retry_at timestamptz,p_error_code text,p_max_attempts integer)
returns table(request_id text,deletion_status text)
language plpgsql security definer
set search_path = pg_catalog, app as $$
declare attempts integer;
begin
  select r.attempt_count into attempts from app.account_deletion_requests r where r.id=p_request_id and r.status='AUTH_DELETION_PENDING' and r.lease_owner=p_worker_id and r.lease_expires_at > p_failed_at for update;
  if attempts is null then raise exception 'ACCOUNT_DELETION_CLAIM_NOT_OWNED'; end if;
  update app.account_deletion_requests set status=case when attempts >= p_max_attempts then 'RECONCILIATION_REQUIRED' else 'AUTH_DELETION_PENDING' end,
    next_attempt_at=p_retry_at,lease_owner=null,lease_expires_at=null,last_error_code=p_error_code,updated_at=p_failed_at where id=p_request_id;
  return query select r.id,r.status from app.account_deletion_requests r where r.id=p_request_id;
end;
$$;

create or replace function app.retry_account_deletion_reconciliation(p_request_id text,p_retry_at timestamptz)
returns void language sql security definer set search_path = pg_catalog, app as $$
  update app.account_deletion_requests set status='AUTH_DELETION_PENDING',attempt_count=0,next_attempt_at=p_retry_at,lease_owner=null,lease_expires_at=null,last_error_code=null,updated_at=p_retry_at
  where id=p_request_id and status='RECONCILIATION_REQUIRED';
$$;

revoke all on function app.prepare_current_account_deletion(text,text,text,timestamptz) from public;
revoke all on function app.complete_current_account_deletion(timestamptz) from public;
revoke all on function app.claim_account_deletion_reconciliation(text,timestamptz,timestamptz,integer) from public;
revoke all on function app.complete_account_deletion_reconciliation(text,text,timestamptz) from public;
revoke all on function app.fail_account_deletion_reconciliation(text,text,timestamptz,timestamptz,text,integer) from public;
revoke all on function app.retry_account_deletion_reconciliation(text,timestamptz) from public;
grant execute on function app.prepare_current_account_deletion(text,text,text,timestamptz) to app_runtime;
grant execute on function app.complete_current_account_deletion(timestamptz) to app_runtime;
grant execute on function app.claim_account_deletion_reconciliation(text,timestamptz,timestamptz,integer),app.complete_account_deletion_reconciliation(text,text,timestamptz),app.fail_account_deletion_reconciliation(text,text,timestamptz,timestamptz,text,integer),app.retry_account_deletion_reconciliation(text,timestamptz) to app_worker;

comment on table app.account_deletion_requests is 'Minimal deletion lifecycle record. The recoverable auth subject is worker-only and cleared at completion. Financial records remain attached to the internal user tombstone for compliance and dispute handling.';
