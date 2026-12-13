-- Make the auth identity unique index non-partial so ON CONFLICT(auth_user_id) can infer it.
drop index if exists public.users_auth_user_id_unique;
create unique index users_auth_user_id_unique on public.users(auth_user_id);
