import type {
  Birthday, CalEvent, Category, EventInput, ImageSubmission, Memory, MonthSetting, Profile, Role, Rsvp,
  RsvpStatus, ServerRole, Settings,
} from "../types";

export type DemoIdentity = "guest" | Role;

/** Everything the UI needs from a backend. Implemented by Supabase and by a local demo store. */
export interface Store {
  mode: "demo" | "supabase";

  getMe(): Promise<Profile | null>;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  updateMyProfile(p: Partial<Pick<Profile, "display_name" | "birthday" | "birthday_public" | "reminder_opt_in" | "reminder_minutes">>): Promise<void>;
  /** demo only */
  setDemoIdentity?(id: DemoIdentity): void;
  getDemoIdentity?(): DemoIdentity;
  resetDemo?(): void;

  getSettings(): Promise<Settings>;
  saveSettings(s: Partial<Settings>): Promise<void>;

  listCategories(): Promise<Category[]>;
  saveCategory(c: Omit<Category, "id"> & { id?: string }): Promise<void>;
  deleteCategory(id: string): Promise<void>;

  listEvents(): Promise<CalEvent[]>;
  saveEvent(e: EventInput): Promise<CalEvent>;
  deleteEvent(id: string): Promise<void>;
  reviewEvent(id: string, status: "approved" | "rejected", reason?: string): Promise<void>;

  listRsvps(): Promise<Rsvp[]>;
  setRsvp(eventId: string, occurrenceDate: string, status: RsvpStatus | null): Promise<void>;

  listMemories(eventId: string): Promise<Memory[]>;
  addMemory(m: { event_id: string; occurrence_date: string; image_url: string; caption: string | null }): Promise<void>;
  deleteMemory(id: string): Promise<void>;

  listMonthSettings(): Promise<MonthSetting[]>;
  saveMonthSetting(m: MonthSetting): Promise<void>;

  listImageSubmissions(): Promise<ImageSubmission[]>;
  submitImage(s: { month_key: string; image_url: string; caption: string | null }): Promise<void>;
  voteImage(id: string, on: boolean): Promise<void>;
  reviewImage(id: string, status: "selected" | "rejected"): Promise<void>;
  deleteImageSubmission(id: string): Promise<void>;

  listMembers(): Promise<Profile[]>;
  setMemberRole(id: string, role: Role): Promise<void>;
  listBirthdays(): Promise<Birthday[]>;

  listServerRoles(): Promise<ServerRole[]>;
  saveServerRole(r: ServerRole): Promise<void>;
  deleteServerRole(id: string): Promise<void>;
  syncServerRoles(): Promise<number>;

  uploadFile(file: File, folder: string): Promise<string>;
  /** ask the server to post an announcement to Discord (no-op in demo) */
  announce(eventId: string): Promise<void>;
}
