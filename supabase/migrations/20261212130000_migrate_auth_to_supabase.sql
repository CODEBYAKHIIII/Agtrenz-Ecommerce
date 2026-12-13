-- Add Supabase Auth identity mapping. firebase_uid remains the existing primary key during the compatibility period; new rows store the Supabase UUID in it.
alter table public.users add column if not exists auth_user_id uuid references auth.users(id) on delete cascade;
create unique index if not exists users_auth_user_id_unique on public.users(auth_user_id) where auth_user_id is not null;
create unique index if not exists users_email_lowercase_unique on public.users(email) where email is not null;

-- Link any pre-existing Supabase Auth users to matching legacy profiles by verified email.
update public.users u set auth_user_id = a.id
from auth.users a
where u.auth_user_id is null and u.email = lower(a.email) and a.email_confirmed_at is not null
  and not exists (select 1 from public.users x where x.auth_user_id = a.id);

create or replace function public.get_my_app_role()
returns text language sql stable security definer set search_path = public, auth, pg_temp
as $$ select role from public.users where auth_user_id = auth.uid() limit 1; $$;
revoke all on function public.get_my_app_role() from public, anon;
grant execute on function public.get_my_app_role() to authenticated;

create or replace function public.save_my_signup_profile(
  p_role text, p_full_name text, p_country_id uuid default null,
  p_business_type_id uuid default null, p_phone text default null
) returns text language plpgsql security definer set search_path = public, auth, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_email text; v_existing_role text; v_role text;
begin
  if v_uid is null then raise exception 'Authentication required.'; end if;
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  if v_email is null then raise exception 'Verified email is required.'; end if;
  if p_role not in ('buyer','seller') then raise exception 'Invalid signup role.'; end if;
  if length(btrim(coalesce(p_full_name,''))) < 2 or length(btrim(p_full_name)) > 100 then raise exception 'Enter your full name.'; end if;
  if p_phone is not null and p_phone !~ '^\\+[1-9][0-9]{7,14}$' then raise exception 'Enter a valid phone number.'; end if;
  if p_role = 'seller' and p_business_type_id is null then raise exception 'Seller business type is required.'; end if;
  select role into v_existing_role from public.users where auth_user_id = v_uid;
  if v_existing_role = 'admin' then raise exception 'Admin profiles cannot be changed through signup.'; end if;
  v_role := coalesce(v_existing_role, p_role);
  insert into public.users(firebase_uid, auth_user_id, role, full_name, email, phone, country_id, business_type_id, email_verified, phone_verified)
  values(v_uid::text, v_uid, v_role, btrim(p_full_name), v_email, p_phone, p_country_id, p_business_type_id, true, false)
  on conflict(auth_user_id) do update set
    full_name=excluded.full_name, email=excluded.email, phone=coalesce(excluded.phone, users.phone),
    country_id=coalesce(excluded.country_id, users.country_id),
    business_type_id=coalesce(excluded.business_type_id, users.business_type_id),
    email_verified=true, updated_at=now()
  where users.role <> 'admin';
  return v_role;
end; $$;
revoke all on function public.save_my_signup_profile(text,text,uuid,uuid,text) from public, anon;
grant execute on function public.save_my_signup_profile(text,text,uuid,uuid,text) to authenticated;
comment on column public.users.auth_user_id is 'Supabase Auth user UUID; legacy Firebase UID values are retained; new rows use the Supabase UUID in this compatibility key.';
