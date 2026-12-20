-- Newer Supabase projects don't automatically give the API roles access to new tables.
-- Row-level security policies still decide WHICH rows each person can read or change;
-- these grants only let the requests reach the tables at all. Safe to run more than once.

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
