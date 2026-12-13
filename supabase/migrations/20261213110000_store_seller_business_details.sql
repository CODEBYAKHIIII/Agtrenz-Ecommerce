alter table public.users add column if not exists business_name text;
alter table public.users add column if not exists business_email text;

create or replace function public.save_my_signup_profile(
  p_role text, p_full_name text, p_country_id uuid default null,
  p_business_type_id uuid default null, p_phone text default null,
  p_business_name text default null, p_business_email text default null
) returns text
language plpgsql security definer set search_path = public, auth, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_email text; v_existing_role text; v_role text;
begin
  if v_uid is null then raise exception 'Authentication required.'; end if;
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  if v_email is null then raise exception 'Verified email is required.'; end if;
  if p_role not in ('buyer','seller') then raise exception 'Invalid signup role.'; end if;
  if length(btrim(coalesce(p_full_name,''))) < 2 or length(btrim(p_full_name)) > 100 then raise exception 'Enter your full name.'; end if;
  if p_phone is not null and p_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'Enter a valid phone number.'; end if;
  if p_role = 'seller' and (p_business_type_id is null or length(btrim(coalesce(p_business_name,''))) < 2) then raise exception 'Seller business type and business name are required.'; end if;
  if p_business_email is not null and p_business_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid business email.'; end if;
  select role into v_existing_role from public.users where auth_user_id = v_uid;
  if v_existing_role is null then
    select role into v_existing_role from public.users where email = v_email and auth_user_id is null for update;
  end if;
  if v_existing_role = 'admin' then raise exception 'Admin profiles must be linked manually by an administrator.'; end if;
  v_role := coalesce(v_existing_role, p_role);
  update public.users set auth_user_id = v_uid, role = v_role, full_name = btrim(p_full_name),
    phone = coalesce(p_phone, phone), country_id = coalesce(p_country_id, country_id),
    business_type_id = coalesce(p_business_type_id, business_type_id),
    business_name = coalesce(nullif(btrim(p_business_name),''), business_name),
    business_email = coalesce(nullif(lower(btrim(p_business_email)),''), business_email),
    email_verified = true, updated_at = now()
  where email = v_email and auth_user_id is null and role <> 'admin';
  if found then return v_role; end if;
  insert into public.users(firebase_uid, auth_user_id, role, full_name, email, phone, country_id, business_type_id, business_name, business_email, email_verified, phone_verified)
  values(v_uid::text, v_uid, v_role, btrim(p_full_name), v_email, p_phone, p_country_id, p_business_type_id, nullif(btrim(p_business_name),''), nullif(lower(btrim(p_business_email)),''), true, false)
  on conflict(auth_user_id) do update set
    full_name=excluded.full_name, email=excluded.email, phone=coalesce(excluded.phone, users.phone),
    country_id=coalesce(excluded.country_id, users.country_id),
    business_type_id=coalesce(excluded.business_type_id, users.business_type_id),
    business_name=coalesce(excluded.business_name, users.business_name),
    business_email=coalesce(excluded.business_email, users.business_email),
    email_verified=true, updated_at=now()
  where users.role <> 'admin';
  return v_role;
end;
$$;
revoke all on function public.save_my_signup_profile(text,text,uuid,uuid,text,text,text) from public, anon;
grant execute on function public.save_my_signup_profile(text,text,uuid,uuid,text,text,text) to authenticated;
