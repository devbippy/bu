"use client";
import { createDemoStore } from "./demo";
import { createSupabaseStore } from "./supabase";
import type { Store } from "./types";

export const IS_DEMO = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let store: Store | null = null;
export function getStore(): Store {
  if (!store) store = IS_DEMO ? createDemoStore() : createSupabaseStore();
  return store;
}

export type { Store, DemoIdentity } from "./types";
