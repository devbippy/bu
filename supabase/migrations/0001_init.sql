-- Bading University Community Calendar — database schema
-- Run in the Supabase SQL editor (or `supabase db push`).


-- ───────────────────────────────── profiles ─────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  discord_id text unique,
  username text not null default 'member',
  display_name text,
  avatar_url text,
  role text not null default 'member' check (role in ('member', 'contributor', 'admin')),
  -- 'YYYY-MM-DD', or '0000-MM-DD' when the member keeps their birth year private
  birthday text check (birthday ~ '^\d{4}-\d{2}-\d{2}$'),
  birthday_public boolean not null default false,
  discord_roles text[] not null default '{}',
  in_guild boolean not null default false,
  reminder_opt_in boolean not null default false,
  reminder_minutes int not null default 60,
  created_at timestamptz not null default now()
);

-- Helpers used by row-level security. SECURITY DEFINER so they can read profiles.
create or replace function public.is_service() returns boolean language sql stable as $$
  select coalesce(current_setting('request.jwt.claims', true)::json->>'role', '') = 'service_role'
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from profiles where id = auth.uid()), 'anon')
$$;

create or replace function public.is_admin() returns boolean language sql stable as $$
  select public.my_role() = 'admin'
$$;

create or replace function public.my_discord_roles() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select discord_roles from profiles where id = auth.uid()), '{}')
$$;

alter table public.profiles enable row level security;
-- Public columns only: birthdays, Discord roles and reminder settings stay private.
revoke all on public.profiles from anon, authenticated;
grant select (id, username, display_name, avatar_url, role) on public.profiles to anon, authenticated;
grant update (display_name, birthday, birthday_public, reminder_opt_in, reminder_minutes) on public.profiles to authenticated;
create policy "profiles readable" on public.profiles for select using (true);
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.get_my_profile() returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select * from profiles where id = auth.uid()
$$;

create or replace function public.list_members() returns setof public.profiles
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return query select * from profiles order by role, coalesce(display_name, username);
end $$;

create or replace function public.set_member_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if target = auth.uid() and new_role <> 'admin' then raise exception 'you cannot demote yourself'; end if;
  update profiles set role = new_role where id = target;
end $$;

create or replace function public.list_birthdays()
returns table (user_id uuid, name text, avatar_url text, birthday text)
language sql stable security definer set search_path = public as $$
  select id, coalesce(display_name, username), avatar_url, birthday
  from profiles
  where birthday is not null and (birthday_public or id = auth.uid())
$$;

-- Create a profile whenever someone signs in with Discord for the first time.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare meta jsonb := new.raw_user_meta_data;
begin
  insert into profiles (id, discord_id, username, display_name, avatar_url)
  values (
    new.id,
    meta->>'provider_id',
    coalesce(meta->>'name', meta->>'full_name', 'member'),
    coalesce(meta->'custom_claims'->>'global_name', meta->>'full_name', meta->>'name'),
    meta->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ───────────────────────────────── settings ─────────────────────────────────
create table public.app_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'
);
insert into public.app_settings (id, data) values (1, '{}');
alter table public.app_settings enable row level security;
create policy "settings readable" on public.app_settings for select using (true);
create policy "settings admin" on public.app_settings for update using (is_admin());

create table public.server_roles (
  id text primary key,          -- Discord role ID
  name text not null,
  color text
);
alter table public.server_roles enable row level security;
create policy "roles readable" on public.server_roles for select using (true);
create policy "roles admin" on public.server_roles for all using (is_admin()) with check (is_admin());

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null default '#0a3fa8',
  emoji text not null default '📅',
  sort_order int not null default 0
);
alter table public.categories enable row level security;
create policy "categories readable" on public.categories for select using (true);
create policy "categories admin" on public.categories for all using (is_admin()) with check (is_admin());

insert into public.categories (name, color, emoji, sort_order) values
  ('VC Hangouts', '#5865f2', '🎧', 1),
  ('Gaming', '#16a34a', '🎮', 2),
  ('Movie Nights', '#9b51e0', '🍿', 3),
  ('Birthdays', '#ff4f9a', '🎂', 4),
  ('Holidays', '#e3110f', '🎉', 5),
  ('Community Activities', '#f97316', '💬', 6),
  ('Server Announcements', '#0a3fa8', '📣', 7),
  ('Milestones', '#c99700', '🏆', 8);

-- ───────────────────────────────── events ─────────────────────────────────
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 200),
  cover_url text,
  description text not null default '',
  start_date date not null,
  end_date date,
  start_time text check (start_time ~ '^\d{2}:\d{2}$'),
  end_time text check (end_time ~ '^\d{2}:\d{2}$'),
  category_id uuid references public.categories on delete set null,
  color text,
  host_user_id uuid references public.profiles on delete set null,
  host_name text,
  location_type text not null default 'none' check (location_type in ('none', 'voice', 'text', 'external', 'in_person')),
  location_value text,
  location_url text,
  rsvp_enabled boolean not null default false,
  visibility text not null default 'everyone' check (visibility in ('everyone', 'roles')),
  visible_roles text[] not null default '{}',
  reminders int[] not null default '{}',
  attachments jsonb not null default '[]',
  recurrence jsonb,
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  created_by uuid references public.profiles on delete set null default auth.uid(),
  created_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index events_start_idx on public.events (start_date);
create index events_status_idx on public.events (status);

-- Decide who publishes directly and who goes to the review queue.
create or replace function public.events_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r text := my_role();
  s jsonb := (select data from app_settings where id = 1);
  auto_publish boolean := coalesce((s->>'contributors_auto_publish')::boolean, true);
  members_can_submit boolean := coalesce((s->>'allow_member_submissions')::boolean, true);
begin
  new.updated_at := now();
  if is_service() then return new; end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_by_name := (select coalesce(display_name, username) from profiles where id = auth.uid());
    new.rejection_reason := null;
    if r = 'admin' then
      new.status := coalesce(new.status, 'approved');
    elsif r = 'contributor' then
      new.status := case when auto_publish then 'approved' else 'pending' end;
    elsif r = 'member' and members_can_submit then
      new.status := 'pending';
    else
      raise exception 'You do not have permission to add events.';
    end if;
  else
    new.created_by := old.created_by;
    new.created_by_name := old.created_by_name;
    new.created_at := old.created_at;
    if r <> 'admin' then
      new.status := case when old.status = 'rejected' then 'pending' else old.status end;
      new.rejection_reason := old.rejection_reason;
    end if;
  end if;
  return new;
end $$;

create trigger events_before_insert before insert on public.events
for each row execute function public.events_before_write();
create trigger events_before_update before update on public.events
for each row execute function public.events_before_write();

alter table public.events enable row level security;
create policy "events visible" on public.events for select using (
  is_admin()
  or created_by = auth.uid()
  or (status = 'approved' and (visibility = 'everyone' or visible_roles && my_discord_roles()))
);
create policy "events insert" on public.events for insert with check (auth.uid() is not null);
create policy "events update" on public.events for update using (
  is_admin() or (created_by = auth.uid() and (my_role() = 'contributor' or status <> 'approved'))
);
create policy "events delete" on public.events for delete using (
  is_admin() or (created_by = auth.uid() and (my_role() = 'contributor' or status <> 'approved'))
);

-- ───────────────────────────────── RSVPs ─────────────────────────────────
create table public.rsvps (
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  occurrence_date date not null,
  status text not null check (status in ('going', 'interested', 'not_going')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id, occurrence_date)
);
alter table public.rsvps enable row level security;
create policy "rsvps readable" on public.rsvps for select using (true);
create policy "rsvp own insert" on public.rsvps for insert with check (user_id = auth.uid());
create policy "rsvp own update" on public.rsvps for update using (user_id = auth.uid());
create policy "rsvp own delete" on public.rsvps for delete using (user_id = auth.uid());

-- ───────────────────────────── event memories ─────────────────────────────
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  occurrence_date date not null,
  image_url text not null,
  caption text,
  added_by uuid not null references public.profiles on delete cascade default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.memories enable row level security;
create policy "memories readable" on public.memories for select using (true);
create policy "memories insert" on public.memories for insert with check (added_by = auth.uid());
create policy "memories delete" on public.memories for delete using (added_by = auth.uid() or is_admin());

-- ─────────────────────────── monthly featured images ───────────────────────────
create table public.month_settings (
  month_key text primary key check (month_key ~ '^\d{4}-\d{2}$'),
  image_url text,
  caption text,
  credit text,
  theme text
);
alter table public.month_settings enable row level security;
create policy "months readable" on public.month_settings for select using (true);
create policy "months admin" on public.month_settings for all using (is_admin()) with check (is_admin());

create table public.image_submissions (
  id uuid primary key default gen_random_uuid(),
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  image_url text not null,
  caption text,
  submitted_by uuid not null references public.profiles on delete cascade default auth.uid(),
  status text not null default 'pending' check (status in ('pending', 'selected', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.image_submissions enable row level security;
create policy "subs readable" on public.image_submissions for select using (true);
create policy "subs insert" on public.image_submissions for insert with check (submitted_by = auth.uid() and status = 'pending');
create policy "subs admin update" on public.image_submissions for update using (is_admin());
create policy "subs delete" on public.image_submissions for delete using (submitted_by = auth.uid() or is_admin());

create table public.image_votes (
  submission_id uuid not null references public.image_submissions on delete cascade,
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  primary key (submission_id, user_id)
);
alter table public.image_votes enable row level security;
create policy "votes readable" on public.image_votes for select using (true);
create policy "vote own" on public.image_votes for insert with check (user_id = auth.uid());
create policy "unvote own" on public.image_votes for delete using (user_id = auth.uid());

-- Picking a winner makes it that month's featured image.
create or replace function public.select_image_submission(sub uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s image_submissions;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  update image_submissions set status = 'selected' where id = sub returning * into s;
  insert into month_settings (month_key, image_url, caption, credit)
  values (s.month_key, s.image_url, s.caption,
          'Submitted by ' || (select coalesce(display_name, username) from profiles where id = s.submitted_by))
  on conflict (month_key) do update
    set image_url = excluded.image_url, caption = excluded.caption, credit = excluded.credit;
end $$;

-- ─────────────────────────── Discord reminder log ───────────────────────────
create table public.reminder_log (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table public.reminder_log enable row level security; -- service role only

-- ───────────────────────────────── storage ─────────────────────────────────
insert into storage.buckets (id, name, public) values ('calendar', 'calendar', true)
on conflict (id) do nothing;

create policy "calendar files readable" on storage.objects for select using (bucket_id = 'calendar');
create policy "upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'calendar' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'calendar' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ───────────────────────────── API access grants ─────────────────────────────

grant usage on schema public to anon, authenticated, service_role;

-- Everyone (even logged out) can read the public calendar tables.
grant select on public.app_settings, public.server_roles, public.categories, public.events,
  public.rsvps, public.memories, public.month_settings, public.image_submissions, public.image_votes
  to anon, authenticated;

-- Logged-in members can write; the policies limit what each role may actually change.
grant insert, update, delete on public.app_settings, public.server_roles, public.categories, public.events,
  public.rsvps, public.memories, public.month_settings, public.image_submissions, public.image_votes
  to authenticated;

-- profiles: only the public columns are readable, and only personal settings are editable.
revoke all on public.profiles from anon, authenticated;
grant select (id, username, display_name, avatar_url, role) on public.profiles to anon, authenticated;
grant update (display_name, birthday, birthday_public, reminder_opt_in, reminder_minutes) on public.profiles to authenticated;

-- The server (service_role key) handles login sync and the Discord bot.
grant all on all tables in schema public to service_role;

-- Database functions the app calls.
grant execute on function public.is_service(), public.my_role(), public.is_admin(), public.my_discord_roles(),
  public.get_my_profile(), public.list_birthdays() to anon, authenticated, service_role;
grant execute on function public.list_members(), public.set_member_role(uuid, text),
  public.select_image_submission(uuid) to authenticated, service_role;
