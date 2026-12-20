"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS, type CalEvent, type ImageSubmission, type Memory, type Profile, type Rsvp, type Settings } from "../types";
import type { Store } from "./types";

let client: SupabaseClient | null = null;

/** Accept the URL however it was pasted: trims spaces, a trailing slash, or a copied /rest/v1 path. */
export function projectUrl(raw = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""): string {
  return raw.trim().replace(/\/+(rest|auth)\/v1\/?.*$/, "").replace(/\/+$/, "");
}
export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(projectUrl(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(), {
      auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
    });
  }
  return client;
}

function check<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? []) as NonNullable<T>;
}

type ProfileRef = { username: string; display_name: string | null; avatar_url?: string | null } | null;
const nameOf = (p: ProfileRef) => p?.display_name || p?.username || "Member";

function rowToEvent(r: Record<string, unknown>): CalEvent {
  return {
    ...(r as unknown as CalEvent),
    end_date: (r.end_date as string) ?? null,
    reminders: (r.reminders as number[]) ?? [],
    visible_roles: (r.visible_roles as string[]) ?? [],
    attachments: (r.attachments as CalEvent["attachments"]) ?? [],
  };
}

async function authedFetch(path: string, body: unknown) {
  const { data } = await supabase().auth.getSession();
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json;
}

export function createSupabaseStore(): Store {
  const sb = supabase();
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id ?? null;

  return {
    mode: "supabase",

    async getMe() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const rows = check(await sb.rpc("get_my_profile")) as Profile[];
      return rows?.[0] ?? null;
    },
    async signIn() {
      await sb.auth.signInWithOAuth({
        provider: "discord",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
          scopes: "identify guilds guilds.members.read",
        },
      });
    },
    async signOut() { await sb.auth.signOut(); },
    async updateMyProfile(p) {
      const id = await uid();
      check(await sb.from("profiles").update(p).eq("id", id));
    },

    async getSettings() {
      const res = await sb.from("app_settings").select("data").eq("id", 1).maybeSingle();
      if (res.error) throw new Error(res.error.message);
      return { ...DEFAULT_SETTINGS, ...((res.data?.data as Partial<Settings>) ?? {}) };
    },
    async saveSettings(s) {
      const current = await this.getSettings();
      check(await sb.from("app_settings").update({ data: { ...current, ...s } }).eq("id", 1));
    },

    async listCategories() { return check(await sb.from("categories").select("*").order("sort_order")); },
    async saveCategory(c) {
      if (c.id) check(await sb.from("categories").update(c).eq("id", c.id));
      else check(await sb.from("categories").insert(c));
    },
    async deleteCategory(id) { check(await sb.from("categories").delete().eq("id", id)); },

    async listEvents() {
      const rows = check(await sb.from("events").select("*").order("start_date")) as Record<string, unknown>[];
      return rows.map(rowToEvent);
    },
    async saveEvent(input) {
      const { id, ...rest } = input;
      const payload = { ...rest, end_date: rest.end_date || null };
      const row = id
        ? check(await sb.from("events").update(payload).eq("id", id).select("*").single())
        : check(await sb.from("events").insert(payload).select("*").single());
      return rowToEvent(row as Record<string, unknown>);
    },
    async deleteEvent(id) { check(await sb.from("events").delete().eq("id", id)); },
    async reviewEvent(id, status, reason) {
      check(await sb.from("events").update({ status, rejection_reason: status === "rejected" ? reason ?? null : null }).eq("id", id));
      if (status === "approved") await this.announce(id).catch(() => undefined);
    },

    async listRsvps() {
      const rows = check(await sb.from("rsvps").select("event_id,user_id,occurrence_date,status,profiles(username,display_name,avatar_url)")) as unknown as
        (Omit<Rsvp, "username" | "avatar_url"> & { profiles: ProfileRef })[];
      return rows.map((r) => ({
        event_id: r.event_id, user_id: r.user_id, occurrence_date: r.occurrence_date, status: r.status,
        username: nameOf(r.profiles), avatar_url: r.profiles?.avatar_url ?? null,
      }));
    },
    async setRsvp(eventId, date, status) {
      const user_id = await uid();
      if (!user_id) throw new Error("Please log in first.");
      if (!status) check(await sb.from("rsvps").delete().match({ event_id: eventId, user_id, occurrence_date: date }));
      else check(await sb.from("rsvps").upsert({ event_id: eventId, user_id, occurrence_date: date, status }));
    },

    async listMemories(eventId) {
      const rows = check(await sb.from("memories").select("*,profiles(username,display_name)").eq("event_id", eventId).order("created_at")) as
        (Record<string, unknown> & { profiles: ProfileRef })[];
      return rows.map(({ profiles, ...r }) => ({ ...(r as unknown as Memory), added_by_name: nameOf(profiles) }));
    },
    async addMemory(m) { check(await sb.from("memories").insert(m)); },
    async deleteMemory(id) { check(await sb.from("memories").delete().eq("id", id)); },

    async listMonthSettings() { return check(await sb.from("month_settings").select("*")); },
    async saveMonthSetting(m) { check(await sb.from("month_settings").upsert(m)); },

    async listImageSubmissions() {
      const me = await uid();
      const rows = check(await sb.from("image_submissions").select("*,profiles(username,display_name),image_votes(user_id)").order("created_at", { ascending: false })) as
        (Record<string, unknown> & { profiles: ProfileRef; image_votes: { user_id: string }[] })[];
      return rows.map(({ profiles, image_votes, ...r }) => ({
        ...(r as unknown as ImageSubmission), submitter_name: nameOf(profiles), vote_count: image_votes.length, my_vote: image_votes.some((v) => v.user_id === me),
      }));
    },
    async submitImage(s) { check(await sb.from("image_submissions").insert(s)); },
    async voteImage(id, on) {
      const user_id = await uid();
      if (on) check(await sb.from("image_votes").upsert({ submission_id: id, user_id }));
      else check(await sb.from("image_votes").delete().match({ submission_id: id, user_id }));
    },
    async reviewImage(id, status) {
      if (status === "selected") check(await sb.rpc("select_image_submission", { sub: id }));
      else check(await sb.from("image_submissions").update({ status }).eq("id", id));
    },
    async deleteImageSubmission(id) { check(await sb.from("image_submissions").delete().eq("id", id)); },

    async listMembers() { return check(await sb.rpc("list_members")) as Profile[]; },
    async setMemberRole(id, role) { check(await sb.rpc("set_member_role", { target: id, new_role: role })); },
    async listBirthdays() { return check(await sb.rpc("list_birthdays")); },

    async listServerRoles() { return check(await sb.from("server_roles").select("*").order("name")); },
    async saveServerRole(r) { check(await sb.from("server_roles").upsert(r)); },
    async deleteServerRole(id) { check(await sb.from("server_roles").delete().eq("id", id)); },
    async syncServerRoles() { return (await authedFetch("/api/discord/sync-roles", {})).count as number; },

    async uploadFile(file, folder) {
      const user = await uid();
      if (!user) throw new Error("Please log in first.");
      if (file.size > 10 * 1024 * 1024) throw new Error("Files must be under 10 MB.");
      const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${user}/${folder}/${crypto.randomUUID()}.${ext}`;
      check(await sb.storage.from("calendar").upload(path, file, { contentType: file.type, upsert: false }));
      return sb.storage.from("calendar").getPublicUrl(path).data.publicUrl;
    },
    async announce(eventId) { await authedFetch("/api/discord/announce", { eventId }); },
  };
}
