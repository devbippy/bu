import { json, requestUser } from "@/lib/server/admin";
import { eventEmbed, postWebhook } from "@/lib/server/discord";
import type { CalEvent, Category } from "@/lib/types";

/** Announce a newly published event in the Discord events channel (once per event). */
export async function POST(req: Request) {
  const who = await requestUser(req);
  if (!who) return json({ error: "Not logged in" }, 401);
  const { eventId } = (await req.json().catch(() => ({}))) as { eventId?: string };
  if (!eventId) return json({ error: "eventId required" }, 400);
  const { db, profile } = who;

  const { data: e } = await db.from("events").select("*").eq("id", eventId).single<CalEvent>();
  if (!e || e.status !== "approved") return json({ error: "Event is not published" }, 400);
  if (profile.role !== "admin" && e.created_by !== profile.id) return json({ error: "Not allowed" }, 403);
  if (e.visibility !== "everyone") return json({ skipped: "role-only event" });
  if (!process.env.DISCORD_WEBHOOK_URL) return json({ skipped: "no webhook configured" });

  // dedupe: the primary key makes a second insert fail
  const { error: dup } = await db.from("reminder_log").insert({ key: `announce:${e.id}` });
  if (dup) return json({ skipped: "already announced" });

  const { data: cat } = e.category_id ? await db.from("categories").select("*").eq("id", e.category_id).single<Category>() : { data: null };
  await postWebhook({ content: "📅 **New on the community calendar!**", embeds: [eventEmbed(e, e.start_date, e.end_date ?? e.start_date, cat)] });
  return json({ ok: true });
}
