import { addDays, dateInTz, formatTimeRange, zonedToInstant } from "@/lib/dates";
import { birthdayOccurrences, expandAll } from "@/lib/recurrence";
import { adminClient, json } from "@/lib/server/admin";
import { eventEmbed, eventUrl, postWebhook, sendDM, siteUrl } from "@/lib/server/discord";
import { DEFAULT_SETTINGS, type Birthday, type CalEvent, type Category, type Settings } from "@/lib/types";

export const dynamic = "force-dynamic";

const LOOKBACK_MS = 6 * 3600_000; // catch reminders missed by a late or skipped run

function humanBefore(min: number) {
  if (min % 10080 === 0) return `${min / 10080} week${min === 10080 ? "" : "s"}`;
  if (min % 1440 === 0) return `${min / 1440} day${min === 1440 ? "" : "s"}`;
  if (min % 60 === 0) return `${min / 60} hour${min === 60 ? "" : "s"}`;
  return `${min} minutes`;
}

/**
 * Run this every 5–15 minutes (Vercel Cron, Supabase pg_cron, or any external cron).
 * - posts event reminders in the announcements channel
 * - DMs members who RSVP'd and opted in
 * - posts a morning digest of today's events and birthdays
 * Every message is logged in `reminder_log`, so running it often never double-posts.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? new URL(req.url).searchParams.get("secret");
  if (!secret || given !== secret) return json({ error: "Unauthorized" }, 401);

  const db = adminClient();
  const [{ data: st }, { data: evs }, { data: cats }, { data: rs }, { data: people }] = await Promise.all([
    db.from("app_settings").select("data").eq("id", 1).single(),
    db.from("events").select("*").eq("status", "approved"),
    db.from("categories").select("*"),
    db.from("rsvps").select("event_id,user_id,occurrence_date,status").in("status", ["going", "interested"]),
    db.from("profiles").select("id,discord_id,display_name,username,avatar_url,birthday,birthday_public,reminder_opt_in,reminder_minutes"),
  ]);
  const settings: Settings = { ...DEFAULT_SETTINGS, ...((st?.data as Partial<Settings>) ?? {}) };
  const tz = settings.timezone;
  const events = (evs ?? []) as CalEvent[];
  const catById = new Map(((cats ?? []) as Category[]).map((c) => [c.id, c]));
  const now = Date.now();
  const today = dateInTz(new Date(now), tz);
  const occ = expandAll(events, addDays(today, -1), addDays(today, 8));
  const sent: string[] = [];

  const once = async (key: string, send: () => Promise<unknown>) => {
    const { error } = await db.from("reminder_log").insert({ key });
    if (error) return; // already sent
    try { await send(); sent.push(key); } catch (e) { console.error(key, e); await db.from("reminder_log").delete().eq("key", key); }
  };

  const startOf = (date: string, time: string | null) => zonedToInstant(date, time ?? "00:00", tz).getTime();
  const due = (fire: number) => fire <= now && fire > now - LOOKBACK_MS;

  // 1) channel reminders
  for (const o of occ) {
    const e = o.event;
    if (e.visibility !== "everyone") continue;
    const start = startOf(o.date, e.start_time);
    for (const min of e.reminders ?? []) {
      if (!due(start - min * 60_000)) continue;
      await once(`rem:${e.id}:${o.date}:${min}`, () =>
        postWebhook({
          content: `⏰ **Starting in ${humanBefore(min)}!**`,
          embeds: [eventEmbed(e, o.date, o.endDate, e.category_id ? catById.get(e.category_id) : null)],
        }),
      );
    }
  }

  // 2) personal DMs for people who RSVP'd and opted in
  if (process.env.DISCORD_BOT_TOKEN) {
    const byId = new Map((people ?? []).map((p) => [p.id, p]));
    for (const r of rs ?? []) {
      const p = byId.get(r.user_id);
      if (!p?.reminder_opt_in || !p.discord_id) continue;
      const o = occ.find((x) => x.event.id === r.event_id && x.date === r.occurrence_date);
      if (!o) continue;
      const start = startOf(o.date, o.event.start_time);
      if (!due(start - (p.reminder_minutes ?? 60) * 60_000)) continue;
      await once(`dm:${p.id}:${o.event.id}:${o.date}`, () =>
        sendDM(p.discord_id!, {
          content: `Hi ${p.display_name ?? p.username}! 💌 Reminder: **${o.event.title}** starts in ${humanBefore(p.reminder_minutes ?? 60)} (${formatTimeRange(o.event.start_time, o.event.end_time)}).${siteUrl() ? `\n${eventUrl(o.event, o.date)}` : ""}`,
        }),
      );
    }
  }

  // 3) morning digest (first run after 8 AM local time)
  const localHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(new Date(now)));
  if (localHour >= 8) {
    const bdays: Birthday[] = (people ?? [])
      .filter((p) => p.birthday && p.birthday_public)
      .map((p) => ({ user_id: p.id, name: p.display_name ?? p.username, avatar_url: p.avatar_url, birthday: p.birthday! }));
    const todays = occ.filter((o) => o.date <= today && o.endDate >= today && o.event.visibility === "everyone");
    const todaysBdays = birthdayOccurrences(bdays, today, today, null);
    if (todays.length || todaysBdays.length) {
      const lines = [
        ...todaysBdays.map((b) => `🎂 Happy birthday, **${b.event.host_name}**! Drop some love in the chat 💗`),
        ...todays.map((o) => `${(o.event.category_id && catById.get(o.event.category_id)?.emoji) || "📅"} **${o.event.title}** · ${formatTimeRange(o.event.start_time, o.event.end_time)}${siteUrl() ? ` · <${eventUrl(o.event, o.date)}>` : ""}`),
      ];
      await once(`digest:${today}`, () => postWebhook({ content: `☀️ **Good morning, BU! Here's today on the calendar:**\n${lines.join("\n")}`.slice(0, 1990) }));
    }
  }

  return json({ ok: true, sent });
}
