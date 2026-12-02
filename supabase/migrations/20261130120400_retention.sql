-- Data retention (DPDP Act 2023 – keep enquiry data only as long as needed).
--  * Enquiries (and their items, via cascade) older than 12 months are deleted.
--  * Rate-limit events older than 2 days are deleted.
-- Runs daily at 02:30 IST (21:00 UTC) via pg_cron.

create extension if not exists pg_cron;

create or replace function private.purge_expired_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.enquiries where created_at < now() - interval '12 months';
  delete from public.rate_limit_events where created_at < now() - interval '2 days';
end;
$$;

revoke execute on function private.purge_expired_data() from public, anon, authenticated;

-- cron.schedule upserts by job name, so re-running this is safe.
select cron.schedule(
  'purge-expired-data',
  '0 21 * * *',
  $$select private.purge_expired_data();$$
);

-- Manual equivalent (if pg_cron is ever unavailable), run in the SQL editor:
--   select private.purge_expired_data();
