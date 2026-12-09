create table public."Country" (
  id uuid primary key default gen_random_uuid(),
  country_name text not null check (btrim(country_name) <> ''),
  country_code_alpha3 varchar(3) not null unique
    check (country_code_alpha3 ~ '^[A-Z]{3}$'),
  country_code_alpha2 varchar(2) not null unique
    check (country_code_alpha2 ~ '^[A-Z]{2}$'),
  currency_code varchar(3) not null
    check (currency_code ~ '^[A-Z]{3}$'),
  currency_symbol text not null check (btrim(currency_symbol) <> ''),
  phone_isd_code varchar(4) not null
    check (phone_isd_code ~ '^\+[1-9][0-9]{0,2}$'),
  fx_rate_usd numeric(20, 10) not null check (fx_rate_usd > 0),
  created_at timestamptz not null default now()
);

comment on column public."Country".fx_rate_usd is
  'Foreign currency units per 1 USD.';

alter table public."Country" enable row level security;

grant select on table public."Country" to anon, authenticated;

create policy "Country is readable by everyone"
  on public."Country"
  for select
  to anon, authenticated
  using (true);
