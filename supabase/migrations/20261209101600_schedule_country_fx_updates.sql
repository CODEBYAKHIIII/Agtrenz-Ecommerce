create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create or replace function public.verify_country_fx_cron_secret(p_token text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select coalesce(
    p_token is not null
    and exists (
      select 1
      from vault.decrypted_secrets
      where name = 'country_fx_cron_secret'
        and decrypted_secret = p_token
    ),
    false
  );
$$;

revoke all on function public.verify_country_fx_cron_secret(text)
  from public, anon, authenticated;
grant execute on function public.verify_country_fx_cron_secret(text)
  to service_role;

create or replace function public.update_country_fx_rates(p_rates jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_rows integer;
begin
  if jsonb_typeof(p_rates) is distinct from 'object' then
    raise exception 'Country FX rates must be a JSON object';
  end if;

  if p_rates ->> 'USD' is distinct from '1' then
    raise exception 'Country FX rates must use USD as the base currency';
  end if;

  if exists (
    select 1
    from jsonb_each_text(p_rates) as rate(currency_code, rate_value)
    where currency_code !~ '^[A-Z]{3}$'
       or case
            when rate_value ~ '^[0-9]+([.][0-9]+)?$'
              then rate_value::numeric <= 0
            else true
          end
  ) then
    raise exception 'Country FX rates contain an invalid currency or value';
  end if;

  update public."Country" as country
  set fx_rate_usd = (p_rates ->> country.currency_code)::numeric
  where p_rates ? country.currency_code;

  get diagnostics updated_rows = row_count;

  if updated_rows = 0 then
    raise exception 'No Country rows matched the supplied FX rates';
  end if;

  return updated_rows;
end;
$$;

revoke all on function public.update_country_fx_rates(jsonb)
  from public, anon, authenticated;
grant execute on function public.update_country_fx_rates(jsonb)
  to service_role;

do $$
begin
  if not exists (
    select 1
    from vault.secrets
    where name = 'country_fx_cron_secret'
  ) then
    perform vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'country_fx_cron_secret',
      'Authentication for the scheduled Country FX Edge Function'
    );
  end if;
end;
$$;

select cron.schedule(
  'update-country-fx-11-23-utc',
  '0 11,23 * * *',
  $job$
    select net.http_post(
      url := 'https://ksnkroaxpmkzvetjvbpt.supabase.co/functions/v1/update-country-fx',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_r6BW_2H1X39P5CGDLjIJAQ_Qei-gnzg',
        'x-cron-secret', (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'country_fx_cron_secret'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $job$
);
