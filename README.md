# Bading University · Community Calendar

A shared, Discord-powered community calendar for the **Bading University** server. It looks like the classic Filipino wall calendar: a big featured image, a red-and-blue month header, huge date numbers, Philippine holidays, moon phases, and mini calendars at the bottom. Inside it's a modern web app that the whole community runs together.

## Try it in 30 seconds (demo mode)

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. With no Supabase keys, the app runs in **demo mode**: it comes with sample events, birthdays and memories, saved in your browser. Use the bar at the top to switch between **Guest / Member / Contributor / Admin** and see what each can do.

## What's inside

**Public calendar (everyone)**
- Wall-calendar month view with a monthly featured image, Philippine holidays (regular and special days in red), Pride/LGBTQ+ awareness dates, and moon phases (Meeus algorithm, Manila time)
- Other views: **Week**, **Upcoming**, **Birthdays**, and **Memories** (an archive of past events with attendees and photos)
- A **Today** panel with today's events, a countdown to the next community event, and the **Birthday corner**
- Search, event-type filters, and "only my events & RSVPs"
- Event pages with cover, rich-text description, host, location (VC, text channel, link, in person), attachments, RSVP (Going / Interested / Can't), Google Calendar and .ics export, and shareable links
- Seasonal themes: Valentine's (Feb), Pride (Jun), Halloween (Oct), Christmas (Dec), plus a "Sapphic sunset" theme

**Events.** Only the name and date are required. Quick presets (🎂 Birthday, 🎧 Hangout, 🎮 Game night…) fill in sensible defaults, and everything else is in optional sections:
cover image · description (Markdown with toolbar) · date range · start/end time · event type · custom color · host · location · RSVP · visibility (everyone or selected Discord roles) · Discord reminders · attachments · recurrence (daily, weekly on chosen days, monthly by date or "last Saturday", yearly, every N, until a date or after N times, skip single dates)

**Management dashboard**
| | Member | Contributor | Admin / mod |
|---|---|---|---|
| View, RSVP, vote on images, add memory photos, set birthday | ✅ | ✅ | ✅ |
| Suggest events (go to the review queue) | ✅ (can be turned off) | | |
| Add events and edit/delete their own | | ✅ (publish directly, or via review) | ✅ |
| Review queue: approve / decline with reason / edit first | | | ✅ |
| Edit or delete any event, manage event types, member roles, server roles | | | ✅ |
| Monthly featured image and theme, title, logo, colors, toggles | | | ✅ |

**Monthly image contest.** Members submit images for upcoming months and heart their favorites, and an admin picks the winner, which becomes the featured image.

**Discord bot** (`/api/cron/reminders`)
- Announces newly published events in your events channel
- Posts reminders at each event's chosen times (10 min to 1 week before)
- DMs members who RSVP'd and opted in
- Posts a morning digest with today's events and birthday greetings

## Going live

### 1. Supabase
1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run `supabase/migrations/0001_init.sql`. It creates the tables, row-level security, default event types and the `calendar` storage bucket.
3. **Authentication → Providers → Discord**: enable it and paste the Client ID and Secret from step 2.
4. **Authentication → URL Configuration**: set the Site URL to your deployed URL and add `https://YOUR-DOMAIN/auth/callback` (and `http://localhost:3000/auth/callback`) to the redirect URLs.

### 2. Discord application
1. Go to <https://discord.com/developers/applications> → **New Application**.
2. **OAuth2**: copy the Client ID and Secret into Supabase, and add the redirect `https://<your-project>.supabase.co/auth/v1/callback`.
3. **Bot**: create the bot, copy its token (`DISCORD_BOT_TOKEN`), and invite it to the server with the `bot` scope. It needs no special permissions, only to be in the server so it can DM members.
4. In your events channel, go to **Edit Channel → Integrations → Webhooks** and create a webhook (`DISCORD_WEBHOOK_URL`).

Login asks for `identify guilds guilds.members.read`, so the app can read each member's **roles in your server**. Those roles power role-only events and auto-promotion (`DISCORD_ADMIN_ROLE_IDS`, `DISCORD_CONTRIBUTOR_ROLE_IDS`).

### 3. Deploy to Vercel
1. Import the repo into Vercel and add every variable from `.env.example`.
2. Put your own Discord user ID in `ADMIN_DISCORD_IDS`, so you're an admin on your first login.
3. Reminders: `vercel.json` runs the bot once a day at 8 AM Manila time for the morning digest; that's all the free Hobby plan allows. For per-event reminders, call the endpoint every 5–15 minutes from any of these:
   - Vercel Pro: change the schedule to `*/10 * * * *`
   - [cron-job.org](https://cron-job.org) (free): `GET https://YOUR-DOMAIN/api/cron/reminders?secret=YOUR_CRON_SECRET`
   - Supabase `pg_cron` + `pg_net`

   Every message is logged in `reminder_log`, so frequent runs never double-post.

## Project layout

```
src/app/                    pages (calendar, dashboard, auth callback) and API routes
src/components/calendar/    poster (month grid), sidebar, week/upcoming/birthdays/memories views
src/components/modals/      event details, day view, event form, profile
src/components/dashboard/   management dashboard tabs
src/lib/                    dates, recurrence, PH holidays, moon phases, themes, permissions, .ics
src/lib/store/              data layer: Supabase implementation + browser demo implementation
supabase/migrations/        database schema with row-level security
```

Permissions are enforced in the database (row-level security and triggers), not only in the UI. For example, a member's insert is forced to `pending` by a trigger no matter what the browser sends.

## Still to do
- Replace the "BU" placeholder logo: upload yours in **Dashboard → Calendar settings**.
- Eid al-Fitr / al-Adha dates are estimates until proclaimed each year (marked with *). Update `src/lib/holidays.ts` if Malacañang proclaims different dates.
