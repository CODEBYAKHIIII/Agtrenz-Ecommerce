create table public.business_types (
  id uuid primary key default gen_random_uuid(),
  type_name text not null unique check (btrim(type_name) <> ''),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.business_types (type_name, description)
values
  ('Brand', 'A registered or established business brand.'),
  ('Freelancing', 'An independent or freelance seller.'),
  ('Individual', 'An individual seller.')
on conflict (type_name) do nothing;

alter table public.business_types enable row level security;
grant select on table public.business_types to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger
  on table public.business_types from anon, authenticated;

create policy "Active business types are readable by everyone"
  on public.business_types
  for select
  to anon, authenticated
  using (is_active);

create table public.users (
  firebase_uid text primary key check (btrim(firebase_uid) <> ''),
  role text not null check (role in ('buyer', 'seller', 'admin')),
  full_name text not null check (btrim(full_name) <> ''),
  email text,
  phone text,
  country_id uuid references public."Country"(id),
  business_type_id uuid references public.business_types(id),
  email_verified boolean not null default false,
  phone_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_email_lowercase check (email is null or email = lower(email)),
  constraint users_phone_e164 check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  constraint users_have_identity check (email is not null or phone is not null),
  constraint users_have_verified_identity check (email_verified or phone_verified),
  constraint buyer_and_seller_require_country check (role = 'admin' or country_id is not null),
  constraint sellers_require_business_type check (role <> 'seller' or business_type_id is not null)
);

create unique index users_email_lowercase_unique
  on public.users (email)
  where email is not null;

create unique index users_phone_unique
  on public.users (phone)
  where phone is not null;

comment on table public.users is
  'Firebase-linked signup profiles and app roles. Passwords are managed only by Firebase Auth.';

alter table public.users enable row level security;
revoke all on table public.users from anon, authenticated;
grant select on table public.users to service_role;

create or replace function public.save_signup_profile(
  p_firebase_uid text,
  p_role text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_country_id uuid,
  p_business_type_id uuid,
  p_email_verified boolean,
  p_phone_verified boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_role not in ('buyer', 'seller') then
    raise exception 'Signup may only create buyer or seller profiles.';
  end if;

  if p_role = 'seller' and p_business_type_id is null then
    raise exception 'Seller profiles require a business type.';
  end if;

  insert into public.users (
    firebase_uid,
    role,
    full_name,
    email,
    phone,
    country_id,
    business_type_id,
    email_verified,
    phone_verified
  )
  values (
    p_firebase_uid,
    p_role,
    p_full_name,
    p_email,
    p_phone,
    p_country_id,
    p_business_type_id,
    p_email_verified,
    p_phone_verified
  )
  on conflict (firebase_uid) do update
  set
    role = excluded.role,
    full_name = excluded.full_name,
    email = excluded.email,
    phone = excluded.phone,
    country_id = excluded.country_id,
    business_type_id = excluded.business_type_id,
    email_verified = excluded.email_verified,
    phone_verified = excluded.phone_verified,
    updated_at = now()
  where public.users.role <> 'admin';

  if not found then
    raise exception 'Admin profiles cannot be changed through signup.';
  end if;
end;
$$;

revoke all on function public.save_signup_profile(
  text, text, text, text, text, uuid, uuid, boolean, boolean
) from public, anon, authenticated;

grant execute on function public.save_signup_profile(
  text, text, text, text, text, uuid, uuid, boolean, boolean
) to service_role;
