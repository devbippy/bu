import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "../types";

export function adminClient(): SupabaseClient {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+(rest|auth)\/v1\/?.*$/, "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("Supabase is not configured on the server (SUPABASE_SERVICE_ROLE_KEY missing).");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Resolve the calling user from the `Authorization: Bearer <access token>` header. */
export async function requestUser(req: Request): Promise<{ db: SupabaseClient; userId: string; profile: Profile } | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const db = adminClient();
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile, error: pErr } = await db.from("profiles").select("*").eq("id", data.user.id).single();
  if (pErr) throw new Error(`Couldn't read your profile: ${pErr.message}`);
  if (!profile) return null;
  return { db, userId: data.user.id, profile: profile as Profile };
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });

export const envList = (name: string) => (process.env[name] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
