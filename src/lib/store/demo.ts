"use client";
import { avatarArt, coverArt, landscapeArt } from "../art";
import { addDays, todayIn } from "../dates";
import { canSee, isAdmin, publishesDirectly } from "../permissions";
import {
  DEFAULT_SETTINGS, type CalEvent, type Category, type EventInput, type ImageSubmission, type Memory,
  type MonthSetting, type Profile, type Rsvp, type ServerRole, type Settings,
} from "../types";
import type { DemoIdentity, Store } from "./types";

const KEY = "bu-calendar-demo-v1";

interface DemoDB {
  identity: DemoIdentity;
  settings: Settings;
  categories: Category[];
  events: CalEvent[];
  rsvps: Rsvp[];
  memories: Memory[];
  monthSettings: MonthSetting[];
  imageSubs: (Omit<ImageSubmission, "vote_count" | "my_vote"> & { votes: string[] })[];
  members: Profile[];
  serverRoles: ServerRole[];
}

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2));

function member(id: string, name: string, role: Profile["role"], color: string, birthday: string | null, pub: boolean, roles: string[]): Profile {
  return {
    id, discord_id: null, username: name.toLowerCase().replace(/\W+/g, ""), display_name: name,
    avatar_url: avatarArt(name, color), role, birthday, birthday_public: pub, discord_roles: roles,
    reminder_opt_in: true, reminder_minutes: 60,
  };
}

function seed(): DemoDB {
  const today = todayIn();
  const y = Number(today.slice(0, 4));
  const now = new Date().toISOString();
  const members = [
    member("u-kai", "Kai Mendoza", "admin", "#0a3fa8", "1995-12-22", true, ["role-mods", "role-verified"]),
    member("u-joy", "Joy Dizon", "contributor", "#d362a4", "1998-01-03", true, ["role-officers", "role-gamers", "role-verified"]),
    member("u-ria", "Ria Santos", "member", "#ff9a56", "2000-12-27", true, ["role-verified"]),
    member("u-mika", "Mika Reyes", "member", "#22a559", "0000-01-19", true, ["role-verified", "role-gamers"]),
    member("u-andi", "Andi Cruz", "contributor", "#9b51e0", "1997-02-02", true, ["role-officers", "role-verified"]),
    member("u-sam", "Sam Villanueva", "member", "#e3110f", "1999-03-14", false, ["role-verified"]),
    member("u-lou", "Lou Bautista", "member", "#0aa5a8", "2001-01-08", true, ["role-verified"]),
  ];
  const categories: Category[] = [
    { id: "c-vc", name: "VC Hangouts", color: "#5865f2", emoji: "🎧", sort_order: 1 },
    { id: "c-gaming", name: "Gaming", color: "#16a34a", emoji: "🎮", sort_order: 2 },
    { id: "c-movie", name: "Movie Nights", color: "#9b51e0", emoji: "🍿", sort_order: 3 },
    { id: "c-bday", name: "Birthdays", color: "#ff4f9a", emoji: "🎂", sort_order: 4 },
    { id: "c-holiday", name: "Holidays", color: "#e3110f", emoji: "🎉", sort_order: 5 },
    { id: "c-community", name: "Community Activities", color: "#f97316", emoji: "💬", sort_order: 6 },
    { id: "c-announce", name: "Server Announcements", color: "#0a3fa8", emoji: "📣", sort_order: 7 },
    { id: "c-milestone", name: "Milestones", color: "#c99700", emoji: "🏆", sort_order: 8 },
  ];
  const base = (p: Partial<CalEvent> & Pick<CalEvent, "title" | "start_date">): CalEvent => ({
    id: uid(), cover_url: null, description: "", end_date: null, start_time: null, end_time: null,
    category_id: null, color: null, host_user_id: null, host_name: null, location_type: "none",
    location_value: null, location_url: null, rsvp_enabled: false, visibility: "everyone", visible_roles: [],
    reminders: [], attachments: [], recurrence: null, status: "approved", rejection_reason: null,
    created_by: "u-kai", created_by_name: "Kai Mendoza", created_at: now, updated_at: now, ...p,
  });
  const xmas = base({
    id: "e-xmas", title: "BU Christmas Party 🎄", start_date: `${y}-12-23`, start_time: "19:00", end_time: "23:30",
    category_id: "c-community", rsvp_enabled: true, location_type: "voice", location_value: "🔊 Kwentuhan Hall",
    cover_url: coverArt("🎄", "#0f7a3d", "#c8102e", "BU Christmas Party"),
    host_user_id: "u-kai", host_name: "Kai Mendoza", reminders: [1440, 60],
    description: `Our biggest night of the year! 🎁\n\n**Program**\n- 7:00 PM — Kumustahan + icebreakers\n- 8:00 PM — Exchange gift reveal (Secret Santa)\n- 9:00 PM — Karaoke & awarding of the *BU Superlatives*\n- 10:30 PM — Open VC until we sleep\n\nDress code: **anything red, green, or sparkly**. Cameras optional, vibes mandatory. 💅`,
    attachments: [{ kind: "link", url: "https://example.com/secret-santa", name: "Secret Santa wishlist form" }],
  });
  const events: CalEvent[] = [
    xmas,
    base({
      title: "Friday Night VC Hangout", start_date: `${y}-01-09`, start_time: "21:00", end_time: "23:59",
      category_id: "c-vc", rsvp_enabled: true, location_type: "voice", location_value: "🔊 Chika Lounge",
      recurrence: { freq: "weekly", interval: 1, byWeekday: [5] }, reminders: [30],
      description: "Weekly kwentuhan. Drop in, drop out, no pressure. 🫶", host_name: "Rotating hosts",
    }),
    base({
      title: "Game Night: Gartic + Among Us", start_date: `${y}-01-07`, start_time: "20:00", end_time: "22:00",
      category_id: "c-gaming", rsvp_enabled: true, location_type: "voice", location_value: "🎮 Game Room",
      recurrence: { freq: "weekly", interval: 1, byWeekday: [3] }, host_user_id: "u-joy", host_name: "Joy Dizon",
      created_by: "u-joy", created_by_name: "Joy Dizon", reminders: [60],
      description: "Bring your worst drawings. Imposters, we see you. 👀",
    }),
    base({
      title: "Monthly Movie Night", start_date: `${y}-01-31`, start_time: "20:00", end_time: "23:00",
      category_id: "c-movie", rsvp_enabled: true, location_type: "voice", location_value: "🎬 Sinehan (stage)",
      recurrence: { freq: "monthly", interval: 1, monthlyMode: "nth" }, host_user_id: "u-andi", host_name: "Andi Cruz",
      created_by: "u-andi", created_by_name: "Andi Cruz", reminders: [1440, 30],
      cover_url: coverArt("🍿", "#3b0764", "#9b51e0", "Movie Night"),
      description: "Last Saturday of every month. Vote for the movie in **#movie-poll** — sapphic films get priority, obviously. 🎞️",
    }),
    base({
      title: "Sunday Self-Care Check-in", start_date: `${y}-01-04`, start_time: "19:00", end_time: "20:00",
      category_id: "c-community", location_type: "text", location_value: "#how-are-you-really",
      recurrence: { freq: "weekly", interval: 1, byWeekday: [0] },
      description: "A soft thread to share wins, rants, and how you're *really* doing. 💗",
    }),
    base({
      title: "Secret Santa Gift Reveal", start_date: `${y}-12-26`, start_time: "20:00", end_time: "21:30",
      category_id: "c-community", location_type: "text", location_value: "#secret-santa", rsvp_enabled: true,
      cover_url: coverArt("🎁", "#c8102e", "#ff9a56"), host_user_id: "u-joy", host_name: "Joy Dizon",
      created_by: "u-joy", created_by_name: "Joy Dizon",
      description: "Post a photo of your gift and guess who your Santa was! 🎅",
    }),
    base({
      title: "New Year's Countdown VC 🎆", start_date: `${y}-12-31`, end_date: `${y + 1}-01-01`, start_time: "22:00", end_time: "01:00",
      category_id: "c-vc", rsvp_enabled: true, location_type: "voice", location_value: "🔊 Kwentuhan Hall",
      cover_url: coverArt("🎆", "#141b4d", "#d362a4", `Hello ${y + 1}!`), reminders: [60],
      description: "Count down to midnight together, wherever you are. Bring your media noche plates to show off. 🍇",
    }),
    base({
      title: "Bading University Anniversary", start_date: `${y - 1}-01-15`, category_id: "c-milestone",
      recurrence: { freq: "yearly", interval: 1 }, cover_url: coverArt("🏳️‍🌈", "#a30262", "#ff9a56", "Happy Anniversary, BU!"),
      description: "The day the server opened its doors. 🎓 Thank you for building this home with us.",
    }),
    base({
      title: "Server hit 500 members! 🎉", start_date: `${y}-11-08`, category_id: "c-milestone",
      description: "We crossed **500 members** today. Ang dami na natin! Thank you to everyone who invited a friend.",
    }),
    base({
      title: "Halloween Costume Party 🎃", start_date: `${y}-10-31`, start_time: "20:00", end_time: "23:59",
      category_id: "c-community", rsvp_enabled: true, location_type: "voice", location_value: "🔊 Kwentuhan Hall",
      cover_url: coverArt("🎃", "#1c1917", "#f97316", "Costume Party"), host_user_id: "u-andi", host_name: "Andi Cruz",
      description: "Costume contest winners: **Best Aswang** (Mika), **Most Creative** (Lou), **Scariest Ex** (everyone, apparently).",
    }),
    base({
      id: "e-pride", title: "Pride March Meet-up", start_date: `${y}-06-27`, start_time: "13:00", end_time: "20:00",
      category_id: "c-community", rsvp_enabled: true, location_type: "in_person", location_value: "Meeting point: main gate",
      location_url: "https://maps.google.com", cover_url: coverArt("🏳️‍🌈", "#d52d00", "#a30262", "Pride March"),
      description: "Our first in-person meet-up! Look for the BU banner. Bring water, sunscreen, and your loudest outfit.",
    }),
    base({
      title: "Valentine's Speed-Friending 💌", start_date: `${y + 1}-02-14`, start_time: "20:00", end_time: "22:00",
      category_id: "c-community", rsvp_enabled: true, location_type: "voice", location_value: "🔊 Breakout rooms",
      cover_url: coverArt("💌", "#ff4f9a", "#a30262"), description: "Five-minute rounds, zero pressure. Friends first. 💕",
    }),
    base({
      title: "Mama Bea's Birthday", start_date: `${y}-01-05`, category_id: "c-bday", recurrence: { freq: "yearly", interval: 1 },
      description: "Our server founder's birthday! Greet her in #general. 🎂",
    }),
    base({
      title: "Rules refresh + new channels", start_date: `${y + 1}-01-04`, category_id: "c-announce",
      location_type: "text", location_value: "#announcements",
      description: "We're updating the server rules and opening **#career-corner** and **#sapphic-book-club**.",
    }),
    base({
      title: "Sapphic Book Club: First Meeting", start_date: `${y + 1}-01-17`, start_time: "15:00", end_time: "17:00",
      category_id: "c-community", rsvp_enabled: true, location_type: "voice", location_value: "📚 Library VC",
      host_user_id: "u-joy", host_name: "Joy Dizon", created_by: "u-joy", created_by_name: "Joy Dizon",
      description: "We'll vote on our first read. Nominations open in #sapphic-book-club.",
    }),
    base({
      title: "Mods' Planning Meeting", start_date: `${y}-12-28`, start_time: "21:00", end_time: "22:00",
      category_id: "c-announce", visibility: "roles", visible_roles: ["role-mods"], location_type: "voice", location_value: "🔒 Mod VC",
      description: "2027 events calendar planning. Only visible to Mods.",
    }),
    base({
      title: "Karaoke Night (Sing-along VC)", start_date: `${y + 1}-01-09`, start_time: "21:00", end_time: "23:00",
      category_id: "c-vc", status: "pending", rsvp_enabled: true, location_type: "voice", location_value: "🎤 Karaoke Room",
      created_by: "u-ria", created_by_name: "Ria Santos", host_user_id: "u-ria", host_name: "Ria Santos",
      description: "OPM hits only?? Or not. Let's decide together. 🎤",
    }),
    base({
      title: "Valorant 5-stack tryouts", start_date: `${y + 1}-01-10`, start_time: "19:00", end_time: "22:00",
      category_id: "c-gaming", status: "pending", created_by: "u-mika", created_by_name: "Mika Reyes",
      host_name: "Mika Reyes", location_type: "voice", location_value: "🎮 Game Room",
      description: "Looking for 4 more for our server team!",
    }),
  ];
  const rsvp = (user: Profile, event_id: string, occurrence_date: string, status: Rsvp["status"] = "going"): Rsvp => ({
    event_id, occurrence_date, status, user_id: user.id, username: user.display_name ?? user.username, avatar_url: user.avatar_url,
  });
  const halloween = events.find((e) => e.title.startsWith("Halloween"))!;
  const rsvps: Rsvp[] = [
    ...members.slice(0, 6).map((m, i) => rsvp(m, "e-xmas", xmas.start_date, i === 5 ? "interested" : "going")),
    ...members.slice(1, 7).map((m) => rsvp(m, halloween.id, halloween.start_date)),
    ...members.slice(0, 4).map((m) => rsvp(m, "e-pride", `${y}-06-27`)),
  ];
  const memories: Memory[] = [
    { id: uid(), event_id: halloween.id, occurrence_date: halloween.start_date, image_url: coverArt("🧛‍♀️", "#1c1917", "#7f1d1d", "Best Aswang"), caption: "Mika's aswang look won by a landslide", added_by: "u-mika", added_by_name: "Mika Reyes", created_at: now },
    { id: uid(), event_id: halloween.id, occurrence_date: halloween.start_date, image_url: coverArt("👻", "#312e81", "#f97316"), caption: "Group screenshot (we tried)", added_by: "u-andi", added_by_name: "Andi Cruz", created_at: now },
    { id: uid(), event_id: "e-pride", occurrence_date: `${y}-06-27`, image_url: coverArt("🌈", "#d52d00", "#ff9a56", "We were there!"), caption: "BU contingent!", added_by: "u-kai", added_by_name: "Kai Mendoza", created_at: now },
  ];
  const nextMonth = addDays(today, 32).slice(0, 7);
  return {
    identity: "admin",
    settings: { ...DEFAULT_SETTINGS },
    categories,
    events,
    rsvps,
    memories,
    monthSettings: [
      { month_key: `${y}-12`, image_url: landscapeArt("snow"), caption: "Maligayang Pasko, BU! 🎄", credit: "Featured art", theme: null },
      { month_key: `${y}-06`, image_url: landscapeArt("sunset"), caption: "Happy Pride! 🏳️‍🌈", credit: null, theme: "pride" },
    ],
    imageSubs: [
      { id: uid(), month_key: nextMonth, image_url: landscapeArt("sunset"), caption: "Sapphic sunset for the new year 🧡🤍💗", submitted_by: "u-ria", submitter_name: "Ria Santos", status: "pending", votes: ["u-joy", "u-mika", "u-lou"], created_at: now },
      { id: uid(), month_key: nextMonth, image_url: landscapeArt("night"), caption: "Starry night VC vibes", submitted_by: "u-lou", submitter_name: "Lou Bautista", status: "pending", votes: ["u-andi"], created_at: now },
    ],
    members,
    serverRoles: [
      { id: "role-mods", name: "Mods", color: "#e3110f" },
      { id: "role-officers", name: "Org Officers", color: "#c99700" },
      { id: "role-verified", name: "Verified Bading", color: "#5865f2" },
      { id: "role-gamers", name: "Gamers", color: "#16a34a" },
    ],
  };
}

const IDENTITY_USER: Record<Exclude<DemoIdentity, "guest">, string> = { admin: "u-kai", contributor: "u-joy", member: "u-ria" };

export async function shrinkImage(file: File, max = 1600): Promise<string> {
  const dataUrl = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return dataUrl;
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = dataUrl;
  });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}

export function createDemoStore(): Store {
  let db: DemoDB;
  const load = () => {
    if (db) return db;
    try {
      const raw = localStorage.getItem(KEY);
      db = raw ? (JSON.parse(raw) as DemoDB) : seed();
    } catch {
      db = seed();
    }
    return db;
  };
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch (e) {
      console.warn("Demo storage is full; changes will not persist across reloads.", e);
    }
  };
  const me = (): Profile | null => {
    const d = load();
    if (d.identity === "guest") return null;
    return d.members.find((m) => m.id === IDENTITY_USER[d.identity as Exclude<DemoIdentity, "guest">]) ?? null;
  };
  const requireMe = () => {
    const m = me();
    if (!m) throw new Error("Please log in first.");
    return m;
  };
  const requireAdmin = () => {
    const m = requireMe();
    if (!isAdmin(m)) throw new Error("Only admins can do that.");
    return m;
  };

  return {
    mode: "demo",
    async getMe() { return me(); },
    async signIn() { load().identity = "member"; save(); },
    async signOut() { load().identity = "guest"; save(); },
    setDemoIdentity(id) {
      const d = load();
      d.identity = id;
      // the role of the demo user follows the switcher
      if (id !== "guest") {
        const m = d.members.find((x) => x.id === IDENTITY_USER[id]);
        if (m) m.role = id;
      }
      save();
    },
    getDemoIdentity() { return load().identity; },
    resetDemo() { localStorage.removeItem(KEY); db = undefined as unknown as DemoDB; load(); },
    async updateMyProfile(p) {
      const m = requireMe();
      Object.assign(m, p);
      save();
    },

    async getSettings() { return { ...DEFAULT_SETTINGS, ...load().settings }; },
    async saveSettings(s) { requireAdmin(); Object.assign(load().settings, s); save(); },

    async listCategories() { return [...load().categories].sort((a, b) => a.sort_order - b.sort_order); },
    async saveCategory(c) {
      requireAdmin();
      const d = load();
      const i = d.categories.findIndex((x) => x.id === c.id);
      if (i >= 0) d.categories[i] = { ...d.categories[i], ...c } as Category;
      else d.categories.push({ ...c, id: uid() });
      save();
    },
    async deleteCategory(id) {
      requireAdmin();
      const d = load();
      d.categories = d.categories.filter((c) => c.id !== id);
      d.events.forEach((e) => { if (e.category_id === id) e.category_id = null; });
      save();
    },

    async listEvents() {
      const m = me();
      return load().events.filter((e) => canSee(m, e));
    },
    async saveEvent(input) {
      const m = requireMe();
      const d = load();
      const settings = { ...DEFAULT_SETTINGS, ...d.settings };
      const now = new Date().toISOString();
      if (input.id) {
        const existing = d.events.find((e) => e.id === input.id);
        if (!existing) throw new Error("Event not found");
        const merged: CalEvent = { ...existing, ...input, updated_at: now } as CalEvent;
        if (!isAdmin(m) && existing.status === "rejected") merged.status = "pending";
        d.events[d.events.indexOf(existing)] = merged;
        save();
        return merged;
      }
      if (!publishesDirectly(m, settings) && !settings.allow_member_submissions && m.role === "member")
        throw new Error("Member submissions are turned off.");
      const created: CalEvent = {
        ...(input as EventInput), id: uid(), status: publishesDirectly(m, settings) ? "approved" : "pending",
        rejection_reason: null, created_by: m.id, created_by_name: m.display_name ?? m.username,
        created_at: now, updated_at: now,
      } as CalEvent;
      d.events.push(created);
      save();
      return created;
    },
    async deleteEvent(id) {
      requireMe();
      const d = load();
      d.events = d.events.filter((e) => e.id !== id);
      d.rsvps = d.rsvps.filter((r) => r.event_id !== id);
      save();
    },
    async reviewEvent(id, status, reason) {
      requireAdmin();
      const e = load().events.find((x) => x.id === id);
      if (e) { e.status = status; e.rejection_reason = status === "rejected" ? reason ?? null : null; }
      save();
    },

    async listRsvps() { return load().rsvps; },
    async setRsvp(eventId, date, status) {
      const m = requireMe();
      const d = load();
      d.rsvps = d.rsvps.filter((r) => !(r.event_id === eventId && r.occurrence_date === date && r.user_id === m.id));
      if (status) d.rsvps.push({ event_id: eventId, occurrence_date: date, status, user_id: m.id, username: m.display_name ?? m.username, avatar_url: m.avatar_url });
      save();
    },

    async listMemories(eventId) { return load().memories.filter((x) => x.event_id === eventId); },
    async addMemory(x) {
      const m = requireMe();
      load().memories.push({ ...x, id: uid(), added_by: m.id, added_by_name: m.display_name ?? m.username, created_at: new Date().toISOString() });
      save();
    },
    async deleteMemory(id) { requireMe(); const d = load(); d.memories = d.memories.filter((x) => x.id !== id); save(); },

    async listMonthSettings() { return load().monthSettings; },
    async saveMonthSetting(ms) {
      requireAdmin();
      const d = load();
      d.monthSettings = [...d.monthSettings.filter((x) => x.month_key !== ms.month_key), ms];
      save();
    },

    async listImageSubmissions() {
      const m = me();
      return load().imageSubs.map(({ votes, ...s }) => ({ ...s, vote_count: votes.length, my_vote: !!m && votes.includes(m.id) }));
    },
    async submitImage(s) {
      const m = requireMe();
      load().imageSubs.push({ ...s, id: uid(), submitted_by: m.id, submitter_name: m.display_name ?? m.username, status: "pending", votes: [], created_at: new Date().toISOString() });
      save();
    },
    async voteImage(id, on) {
      const m = requireMe();
      const s = load().imageSubs.find((x) => x.id === id);
      if (!s) return;
      s.votes = s.votes.filter((v) => v !== m.id);
      if (on) s.votes.push(m.id);
      save();
    },
    async reviewImage(id, status) {
      requireAdmin();
      const d = load();
      const s = d.imageSubs.find((x) => x.id === id);
      if (!s) return;
      s.status = status;
      if (status === "selected") {
        const prev = d.monthSettings.find((x) => x.month_key === s.month_key);
        d.monthSettings = [...d.monthSettings.filter((x) => x.month_key !== s.month_key),
          { month_key: s.month_key, image_url: s.image_url, caption: s.caption, credit: `Submitted by ${s.submitter_name}`, theme: prev?.theme ?? null }];
      }
      save();
    },
    async deleteImageSubmission(id) { requireMe(); const d = load(); d.imageSubs = d.imageSubs.filter((x) => x.id !== id); save(); },

    async listMembers() { requireAdmin(); return load().members; },
    async setMemberRole(id, role) {
      requireAdmin();
      const m = load().members.find((x) => x.id === id);
      if (m) m.role = role;
      save();
    },
    async listBirthdays() {
      const m = me();
      return load().members
        .filter((x) => x.birthday && (x.birthday_public || x.id === m?.id))
        .map((x) => ({ user_id: x.id, name: x.display_name ?? x.username, avatar_url: x.avatar_url, birthday: x.birthday! }));
    },

    async listServerRoles() { return load().serverRoles; },
    async saveServerRole(r) {
      requireAdmin();
      const d = load();
      d.serverRoles = [...d.serverRoles.filter((x) => x.id !== r.id), r];
      save();
    },
    async deleteServerRole(id) { requireAdmin(); const d = load(); d.serverRoles = d.serverRoles.filter((x) => x.id !== id); save(); },
    async syncServerRoles() { requireAdmin(); return load().serverRoles.length; },

    async uploadFile(file) {
      requireMe();
      if (file.size > 8 * 1024 * 1024) throw new Error("Demo mode keeps files in your browser; please use files under 8 MB.");
      return shrinkImage(file);
    },
    async announce() { /* no Discord in demo */ },
  };
}
