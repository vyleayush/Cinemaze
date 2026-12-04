-- Apply once in the Supabase SQL editor. Auth users are managed by Supabase Auth.
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 30),
  color text not null default '#a56b4c' check (color ~ '^#[0-9a-fA-F]{6}$'),
  state jsonb not null default '{"list":[],"history":{},"preferences":{}}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bounded_profile_state check (pg_column_size(state) < 2000000)
);
create index if not exists profiles_owner on public.profiles(owner_id);
alter table public.profiles enable row level security;
create policy "Read own profiles" on public.profiles for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Create own profiles" on public.profiles for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Update own profiles" on public.profiles for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Delete own profiles" on public.profiles for delete to authenticated using ((select auth.uid()) = owner_id);

-- Administrator roles are assigned through trusted SQL only. No client may modify them.
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_shape check (
    data->>'id' = id::text
    and length(data->>'title') between 1 and 200
    and data->>'type' in ('movie','tv')
    and length(data->>'description') <= 2000
    and (data->>'image') ~ '^https://'
    and ((data->>'source') is null or ((data->>'source') ~ '^https://' and length(data->>'license') > 0))
  ),
  constraint bounded_media check (pg_column_size(data) < 100000)
);
alter table public.media enable row level security;
create policy "Read published media" on public.media for select to anon, authenticated using (true);
create policy "Administrators insert media" on public.media for insert to authenticated with check ((select public.is_admin()));
create policy "Administrators update media" on public.media for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Administrators delete media" on public.media for delete to authenticated using ((select public.is_admin()));

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger profiles_updated before update on public.profiles for each row execute function public.touch_updated_at();
create trigger media_updated before update on public.media for each row execute function public.touch_updated_at();

-- Media objects are public only when an administrator deliberately uploads them.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('cinemaze','cinemaze',true,104857600,array['video/mp4','video/webm','image/jpeg','image/png','image/webp','text/vtt']) on conflict (id) do nothing;
create policy "Read published assets" on storage.objects for select using (bucket_id = 'cinemaze');
create policy "Admin uploads only" on storage.objects for insert to authenticated with check (bucket_id='cinemaze' and (select public.is_admin()));
create policy "Admin asset updates only" on storage.objects for update to authenticated using (bucket_id='cinemaze' and (select public.is_admin())) with check (bucket_id='cinemaze' and (select public.is_admin()));
create policy "Admin asset deletes only" on storage.objects for delete to authenticated using (bucket_id='cinemaze' and (select public.is_admin()));
