create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_agtrenz_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    where u.auth_user_id = (select auth.uid())
      and u.role = 'admin'
  );
$$;

revoke all on function private.is_agtrenz_admin() from public, anon;
grant execute on function private.is_agtrenz_admin() to authenticated;

create table if not exists public.sponsored_products (
  id uuid primary key default gen_random_uuid(),
  section text not null
    check (section in ('featured', 'trending', 'hot-deals', 'genz')),
  seller_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null check (btrim(product_id) <> ''),
  start_at timestamptz not null,
  end_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sponsored_products_valid_period check (end_at > start_at),
  constraint sponsored_products_section_product_unique unique (section, product_id)
);

create index if not exists sponsored_products_active_section_period_idx
  on public.sponsored_products (section, start_at, end_at)
  where is_active = true;
create index if not exists sponsored_products_seller_idx
  on public.sponsored_products (seller_id);

alter table public.sponsored_products enable row level security;

drop policy if exists "Public can read active sponsored products" on public.sponsored_products;
create policy "Public can read active sponsored products"
on public.sponsored_products for select to anon, authenticated
using (is_active = true and start_at <= now() and end_at > now());

drop policy if exists "Admins can read all sponsored products" on public.sponsored_products;
create policy "Admins can read all sponsored products"
on public.sponsored_products for select to authenticated
using (private.is_agtrenz_admin());

drop policy if exists "Admins can insert sponsored products" on public.sponsored_products;
create policy "Admins can insert sponsored products"
on public.sponsored_products for insert to authenticated
with check (private.is_agtrenz_admin());

drop policy if exists "Admins can update sponsored products" on public.sponsored_products;
create policy "Admins can update sponsored products"
on public.sponsored_products for update to authenticated
using (private.is_agtrenz_admin())
with check (private.is_agtrenz_admin());

drop policy if exists "Admins can delete sponsored products" on public.sponsored_products;
create policy "Admins can delete sponsored products"
on public.sponsored_products for delete to authenticated
using (private.is_agtrenz_admin());

grant select on public.sponsored_products to anon, authenticated;
grant insert, update, delete on public.sponsored_products to authenticated;

create or replace function public.admin_add_sponsored_products(
  p_section text, p_seller_id uuid, p_product_ids text[],
  p_start_at timestamptz, p_end_at timestamptz
)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not private.is_agtrenz_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_section not in ('featured', 'trending', 'hot-deals', 'genz') then
    raise exception 'Invalid sponsored section';
  end if;
  if p_start_at is null or p_end_at is null or p_end_at <= p_start_at then
    raise exception 'Invalid sponsored product period';
  end if;
  if not exists (
    select 1 from public.users u
    where u.auth_user_id = p_seller_id and u.role = 'seller'
  ) then
    raise exception 'Seller account not found';
  end if;
  if coalesce(array_length(p_product_ids, 1), 0) = 0 then
    raise exception 'Select at least one product';
  end if;
  if array_length(p_product_ids, 1) > 100 then
    raise exception 'A section can contain at most 100 products';
  end if;

  insert into public.sponsored_products
    (section, seller_id, product_id, start_at, end_at, is_active)
  select p_section, p_seller_id, product_id, p_start_at, p_end_at, true
  from (select distinct unnest(p_product_ids) as product_id) selected
  where btrim(product_id) <> ''
  on conflict (section, product_id) do update
    set seller_id = excluded.seller_id,
        start_at = excluded.start_at,
        end_at = excluded.end_at,
        is_active = true,
        updated_at = now();
end;
$$;

create or replace function public.admin_replace_sponsored_section(
  p_section text, p_seller_id uuid, p_product_ids text[],
  p_start_at timestamptz, p_end_at timestamptz
)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not private.is_agtrenz_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_section not in ('featured', 'trending', 'hot-deals', 'genz') then
    raise exception 'Invalid sponsored section';
  end if;
  if p_start_at is null or p_end_at is null or p_end_at <= p_start_at then
    raise exception 'Invalid sponsored product period';
  end if;
  if not exists (
    select 1 from public.users u
    where u.auth_user_id = p_seller_id and u.role = 'seller'
  ) then
    raise exception 'Seller account not found';
  end if;
  if coalesce(array_length(p_product_ids, 1), 0) = 0 then
    raise exception 'Select at least one product';
  end if;
  if array_length(p_product_ids, 1) > 100 then
    raise exception 'A section can contain at most 100 products';
  end if;

  delete from public.sponsored_products
  where section = p_section and seller_id = p_seller_id;

  perform public.admin_add_sponsored_products(
    p_section, p_seller_id, p_product_ids, p_start_at, p_end_at
  );
end;
$$;

create or replace function public.admin_remove_sponsored_product(
  p_section text, p_product_id text
)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not private.is_agtrenz_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  delete from public.sponsored_products
  where section = p_section and product_id = p_product_id;
end;
$$;

create or replace function public.admin_delete_sponsored_section(
  p_section text, p_seller_id uuid
)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not private.is_agtrenz_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  delete from public.sponsored_products
  where section = p_section and seller_id = p_seller_id;
end;
$$;

revoke all on function public.admin_add_sponsored_products(text, uuid, text[], timestamptz, timestamptz) from public, anon;
revoke all on function public.admin_replace_sponsored_section(text, uuid, text[], timestamptz, timestamptz) from public, anon;
revoke all on function public.admin_remove_sponsored_product(text, text) from public, anon;
revoke all on function public.admin_delete_sponsored_section(text, uuid) from public, anon;
grant execute on function public.admin_add_sponsored_products(text, uuid, text[], timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_replace_sponsored_section(text, uuid, text[], timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_remove_sponsored_product(text, text) to authenticated;
grant execute on function public.admin_delete_sponsored_section(text, uuid) to authenticated;
