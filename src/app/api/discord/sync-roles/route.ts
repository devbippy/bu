import { json, requestUser } from "@/lib/server/admin";
import { guildRoles } from "@/lib/server/discord";

export async function POST(req: Request) {
  const who = await requestUser(req);
  if (!who || who.profile.role !== "admin") return json({ error: "Admins only" }, 403);
  if (!process.env.DISCORD_BOT_TOKEN || !process.env.DISCORD_GUILD_ID) return json({ error: "Set DISCORD_BOT_TOKEN and DISCORD_GUILD_ID to sync roles." }, 400);
  try {
    const roles = (await guildRoles()).filter((r) => r.name !== "@everyone" && !r.managed);
    const rows = roles.map((r) => ({ id: r.id, name: r.name, color: r.color ? `#${r.color.toString(16).padStart(6, "0")}` : null }));
    const { error } = await who.db.from("server_roles").upsert(rows);
    if (error) throw error;
    return json({ count: rows.length });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
}
