"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { todayIn } from "@/lib/dates";
import { birthdayOccurrences, expandAll } from "@/lib/recurrence";
import { getStore, type Store } from "@/lib/store";
import {
  DEFAULT_SETTINGS, type Birthday, type CalEvent, type Category, type MonthSetting, type Occurrence, type Profile,
  type Rsvp, type ServerRole, type Settings,
} from "@/lib/types";

export type ModalState =
  | { kind: "event"; occurrence: Occurrence }
  | { kind: "day"; date: string }
  | { kind: "form"; event?: CalEvent; date?: string; copy?: CalEvent }
  | { kind: "profile" }
  | null;

interface Filters {
  categories: string[]; // empty = all
  search: string;
  mine: boolean; // only events I RSVP'd to or created
}

interface AppCtx {
  store: Store;
  ready: boolean;
  me: Profile | null;
  settings: Settings;
  categories: Category[];
  events: CalEvent[];
  rsvps: Rsvp[];
  monthSettings: MonthSetting[];
  birthdays: Birthday[];
  serverRoles: ServerRole[];
  today: string;
  refresh: () => Promise<void>;
  categoryOf: (e: CalEvent) => Category | undefined;
  colorOf: (e: CalEvent) => string;
  /** published (+ my pending) occurrences in a range, with filters applied */
  occurrences: (from: string, to: string, opts?: { unfiltered?: boolean }) => Occurrence[];
  filters: Filters;
  setFilters: (f: Partial<Filters>) => void;
  modal: ModalState;
  setModal: (m: ModalState) => void;
  toast: (msg: string, kind?: "ok" | "error") => void;
  toasts: { id: number; msg: string; kind: "ok" | "error" }[];
  run: <T>(fn: () => Promise<T>, success?: string) => Promise<T | undefined>;
}

const Ctx = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const store = useMemo(() => getStore(), []);
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [monthSettings, setMonthSettings] = useState<MonthSetting[]>([]);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [serverRoles, setServerRoles] = useState<ServerRole[]>([]);
  const [filters, setFiltersState] = useState<Filters>({ categories: [], search: "", mine: false });
  const [modal, setModal] = useState<ModalState>(null);
  const [toasts, setToasts] = useState<AppCtx["toasts"]>([]);
  const today = todayIn(settings.timezone);

  const toast = useCallback((msg: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [m, s, c, e, r, ms, b, sr] = await Promise.all([
        store.getMe(), store.getSettings(), store.listCategories(), store.listEvents(), store.listRsvps(),
        store.listMonthSettings(), store.listBirthdays(), store.listServerRoles(),
      ]);
      setMe(m); setSettings(s); setCategories(c); setEvents(e); setRsvps(r); setMonthSettings(ms); setBirthdays(b); setServerRoles(sr);
    } catch (err) {
      toast(`Couldn't load the calendar: ${(err as Error).message}`, "error");
    } finally {
      setReady(true);
    }
  }, [store, toast]);

  useEffect(() => { refresh(); }, [refresh]);

  const run = useCallback(async <T,>(fn: () => Promise<T>, success?: string) => {
    try {
      const out = await fn();
      if (success) toast(success);
      await refresh();
      return out;
    } catch (err) {
      toast((err as Error).message, "error");
      return undefined;
    }
  }, [refresh, toast]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const categoryOf = useCallback((e: CalEvent) => (e.category_id ? catMap.get(e.category_id) : undefined), [catMap]);
  const colorOf = useCallback((e: CalEvent) => e.color || categoryOf(e)?.color || settings.primary_color, [categoryOf, settings.primary_color]);
  const bdayCat = useMemo(() => categories.find((c) => /birthday/i.test(c.name))?.id ?? null, [categories]);

  const occurrences = useCallback((from: string, to: string, opts?: { unfiltered?: boolean }) => {
    const visible = events.filter((e) => e.status === "approved" || (me && e.created_by === me.id && e.status === "pending"));
    let occ = [...expandAll(visible, from, to), ...birthdayOccurrences(birthdays, from, to, bdayCat)];
    if (!opts?.unfiltered) {
      if (filters.categories.length) occ = occ.filter((o) => o.event.category_id && filters.categories.includes(o.event.category_id));
      if (filters.search.trim()) {
        const q = filters.search.trim().toLowerCase();
        occ = occ.filter((o) => [o.event.title, o.event.description, o.event.host_name, o.event.location_value].some((s) => s?.toLowerCase().includes(q)));
      }
      if (filters.mine && me) {
        const mineIds = new Set(rsvps.filter((r) => r.user_id === me.id && r.status !== "not_going").map((r) => `${r.event_id}:${r.occurrence_date}`));
        occ = occ.filter((o) => o.event.created_by === me.id || o.event.host_user_id === me.id || mineIds.has(o.key));
      }
    }
    return occ.sort((a, b) => a.date.localeCompare(b.date) || (a.event.start_time ?? "").localeCompare(b.event.start_time ?? ""));
  }, [events, birthdays, bdayCat, filters, me, rsvps]);

  const setFilters = useCallback((f: Partial<Filters>) => setFiltersState((p) => ({ ...p, ...f })), []);

  const value: AppCtx = {
    store, ready, me, settings, categories, events, rsvps, monthSettings, birthdays, serverRoles, today,
    refresh, categoryOf, colorOf, occurrences, filters, setFilters, modal, setModal, toast, toasts, run,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
