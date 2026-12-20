import { envList, json, requestUser } from "@/lib/server/admin";
import { myGuildMember } from "@/lib/server/discord";

/**
 * Called right after Discord login. Reads the member's roles in the server with their
 * own OAuth token, stores them (for role-only events), and promotes configured mods.
 */
export async function POST(req: Request) {
  try {
    return await sync(req);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
}

async function sync(req: Request) {
  const who = await requestUser(req);
  if (!who) return json({ error: "Not logged in" }, 401);
  const { provider_token } = (await req.json().catch(() => ({}))) as { provider_token?: string | null };
  const { db, userId, profile } = who;

  const patch: Record<string, unknown> = {};
  let roles = profile.discord_roles ?? [];
  if (provider_token && process.env.DISCORD_GUILD_ID) {
    try {
      const member = await myGuildMember(provider_token);
      if (!member) {
        patch.in_guild = false;
        if (process.env.REQUIRE_GUILD_MEMBERSHIP === "true") {
          return json({ error: "Only Bading University server members can log in. Join the server first!" }, 403);
        }
      } else {
        roles = member.roles;
        patch.in_guild = true;
        patch.discord_roles = member.roles;
        patch.discord_id = member.user.id;
        patch.username = member.user.username;
        if (!profile.display_name) patch.display_name = member.nick ?? member.user.global_name ?? member.user.username;
        if (member.user.avatar) patch.avatar_url = `https://cdn.discordapp.com/avatars/${member.user.id}/${member.user.avatar}.png?size=128`;
      }
    } catch (e) {
      console.error(e);
    }
  }

  // Promote (never demote) based on configuration, so the first admins can bootstrap.
  const discordId = (patch.discord_id as string) ?? profile.discord_id;
  const rank = { member: 0, contributor: 1, admin: 2 } as const;
  let role = profile.role;
  if ((discordId && envList("ADMIN_DISCORD_IDS").includes(discordId)) || roles.some((r) => envList("DISCORD_ADMIN_ROLE_IDS").includes(r))) role = "admin";
  else if (roles.some((r) => envList("DISCORD_CONTRIBUTOR_ROLE_IDS").includes(r)) && rank[role] < 1) role = "contributor";
  if (role !== profile.role) patch.role = role;

  if (Object.keys(patch).length) {
    const { error } = await db.from("profiles").update(patch).eq("id", userId);
    if (error) throw new Error(error.message);
  }
  return json({ ok: true, role });
}
