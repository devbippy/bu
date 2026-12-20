import "server-only";
import { formatRange, formatTimeRange } from "../dates";
import { describeRecurrence } from "../recurrence";
import type { CalEvent, Category } from "../types";

const API = "https://discord.com/api/v10";

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

export function eventUrl(e: CalEvent, date: string) {
  return `${siteUrl()}/?event=${e.id}&d=${date}`;
}

export function eventEmbed(e: CalEvent, date: string, endDate: string, cat?: Category | null, extra?: { title?: string; footer?: string }) {
  const color = parseInt((e.color || cat?.color || "#0a3fa8").replace("#", ""), 16);
  const where = [e.location_value, e.location_url].filter(Boolean).join(" · ");
  const fields = [
    { name: "🗓️ When", value: `${formatRange(date, endDate !== date ? endDate : null)}\n${formatTimeRange(e.start_time, e.end_time)}`, inline: true },
    ...(where ? [{ name: "📍 Where", value: where.slice(0, 1000), inline: true }] : []),
    ...(e.host_name ? [{ name: "🎤 Host", value: e.host_name, inline: true }] : []),
    ...(e.recurrence ? [{ name: "🔁 Repeats", value: describeRecurrence(e.recurrence, e.start_date), inline: false }] : []),
  ];
  return {
    title: `${extra?.title ?? ""}${cat?.emoji ? `${cat.emoji} ` : ""}${e.title}`.slice(0, 256),
    url: siteUrl() ? eventUrl(e, date) : undefined,
    description: e.description.slice(0, 600) + (e.description.length > 600 ? "…" : ""),
    color,
    fields,
    image: e.cover_url?.startsWith("http") ? { url: e.cover_url } : undefined,
    footer: { text: extra?.footer ?? (e.rsvp_enabled ? "RSVP on the community calendar" : "Bading University Calendar") },
  };
}

/** Post to the announcements channel through a webhook. */
export async function postWebhook(payload: { content?: string; embeds?: unknown[] }) {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return false;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "BU Calendar", allowed_mentions: { parse: [] }, ...payload }),
  });
  if (!res.ok) console.error("Discord webhook failed", res.status, await res.text());
  return res.ok;
}

async function bot(path: string, init?: RequestInit) {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) throw new Error("DISCORD_BOT_TOKEN is not set");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`Discord API ${path} → ${res.status} ${await res.text()}`);
  return res.json();
}

/** Send a direct message from the bot. The member must share the server with the bot and allow DMs. */
export async function sendDM(discordUserId: string, payload: { content?: string; embeds?: unknown[] }) {
  const channel = await bot("/users/@me/channels", { method: "POST", body: JSON.stringify({ recipient_id: discordUserId }) });
  await bot(`/channels/${channel.id}/messages`, { method: "POST", body: JSON.stringify(payload) });
}

export async function guildRoles(): Promise<{ id: string; name: string; color: number; managed: boolean }[]> {
  return bot(`/guilds/${process.env.DISCORD_GUILD_ID}/roles`);
}

/** Uses the member's own OAuth token (scope guilds.members.read). */
export async function myGuildMember(providerToken: string) {
  const res = await fetch(`${API}/users/@me/guilds/${process.env.DISCORD_GUILD_ID}/member`, {
    headers: { Authorization: `Bearer ${providerToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Discord member lookup failed (${res.status})`);
  return res.json() as Promise<{ roles: string[]; nick: string | null; avatar: string | null; user: { id: string; username: string; global_name: string | null; avatar: string | null } }>;
}
