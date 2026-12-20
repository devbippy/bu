export type Role = "member" | "contributor" | "admin";

export interface Profile {
  id: string;
  discord_id: string | null;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  role: Role;
  /** "YYYY-MM-DD" or "0000-MM-DD" when the year is private */
  birthday: string | null;
  birthday_public: boolean;
  discord_roles: string[];
  reminder_opt_in: boolean;
  /** default minutes-before for personal DM reminders */
  reminder_minutes: number;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  emoji: string;
  sort_order: number;
}

export type LocationType = "none" | "voice" | "text" | "external" | "in_person";

export interface Attachment {
  kind: "image" | "link" | "file";
  url: string;
  name: string;
}

export type Freq = "daily" | "weekly" | "monthly" | "yearly";

export interface Recurrence {
  freq: Freq;
  interval: number;
  /** weekly: 0 (Sun) … 6 (Sat) */
  byWeekday?: number[];
  /** monthly: same day-of-month, or "the 2nd Friday" style */
  monthlyMode?: "day" | "nth";
  until?: string | null;
  count?: number | null;
  /** skipped occurrence dates (YYYY-MM-DD) */
  exdates?: string[];
}

export type EventStatus = "pending" | "approved" | "rejected";

export interface CalEvent {
  id: string;
  title: string;
  cover_url: string | null;
  description: string;
  start_date: string; // YYYY-MM-DD
  end_date: string | null; // inclusive, for multi-day events
  start_time: string | null; // HH:MM (null = all day)
  end_time: string | null;
  category_id: string | null;
  color: string | null;
  host_user_id: string | null;
  host_name: string | null;
  location_type: LocationType;
  location_value: string | null;
  location_url: string | null;
  rsvp_enabled: boolean;
  visibility: "everyone" | "roles";
  visible_roles: string[];
  reminders: number[]; // minutes before start
  attachments: Attachment[];
  recurrence: Recurrence | null;
  status: EventStatus;
  rejection_reason: string | null;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export type EventInput = Omit<
  CalEvent,
  "id" | "status" | "rejection_reason" | "created_by" | "created_by_name" | "created_at" | "updated_at"
> & { id?: string };

export interface Occurrence {
  key: string;
  event: CalEvent;
  date: string; // start date of this occurrence
  endDate: string; // end date of this occurrence (inclusive)
  virtual?: "birthday";
}

export type RsvpStatus = "going" | "interested" | "not_going";

export interface Rsvp {
  event_id: string;
  user_id: string;
  occurrence_date: string;
  status: RsvpStatus;
  username: string;
  avatar_url: string | null;
}

export interface Memory {
  id: string;
  event_id: string;
  occurrence_date: string;
  image_url: string;
  caption: string | null;
  added_by: string;
  added_by_name: string;
  created_at: string;
}

export type ThemeName = "classic" | "sapphic" | "christmas" | "halloween" | "valentines" | "pride";

export interface MonthSetting {
  month_key: string; // YYYY-MM
  image_url: string | null;
  caption: string | null;
  credit: string | null;
  theme: ThemeName | null;
}

export interface ImageSubmission {
  id: string;
  month_key: string;
  image_url: string;
  caption: string | null;
  submitted_by: string;
  submitter_name: string;
  status: "pending" | "selected" | "rejected";
  vote_count: number;
  my_vote: boolean;
  created_at: string;
}

export interface Settings {
  title: string;
  subtitle: string;
  logo_url: string | null;
  primary_color: string;
  accent_color: string;
  background_color: string;
  theme: ThemeName;
  auto_seasonal_themes: boolean;
  show_ph_holidays: boolean;
  show_pride_dates: boolean;
  show_moon_phases: boolean;
  allow_member_submissions: boolean;
  contributors_auto_publish: boolean;
  timezone: string;
  /* ── look & feel (concept D) ── */
  /** browser tab icon; falls back to the logo, then the built-in icon */
  favicon_url: string | null;
  /** short wordmark in the header, e.g. "BADING U." */
  short_name: string;
  /** the one brand colour: buttons, today, links */
  brand_color: string;
  /** what visitors see before they pick Light / Dark themselves */
  default_mode: ColorMode;
  /** how strongly event colours tint cards and calendar days */
  tint_strength: "soft" | "medium" | "bold";
  /** the little tilt on the featured ticket cards */
  tilt_cards: boolean;
  /** big heading on the home page */
  hero_heading: string;
  /** how many featured tickets to show at the top (0 hides them) */
  featured_count: number;
  /** the view people land on */
  default_view: "upcoming" | "month";
  /** short line shown under the heading, optional */
  announcement: string;
}

export type ColorMode = "system" | "light" | "dark";

export interface ServerRole {
  id: string;
  name: string;
  color: string | null;
}

export interface Birthday {
  user_id: string | null;
  name: string;
  avatar_url: string | null;
  birthday: string; // YYYY-MM-DD or 0000-MM-DD
}

export const DEFAULT_SETTINGS: Settings = {
  title: "Bading University",
  subtitle: "Community Calendar",
  logo_url: null,
  primary_color: "#0a3fa8",
  accent_color: "#e3110f",
  background_color: "#eef2fb",
  theme: "classic",
  auto_seasonal_themes: true,
  show_ph_holidays: true,
  show_pride_dates: true,
  show_moon_phases: true,
  allow_member_submissions: true,
  contributors_auto_publish: true,
  timezone: "Asia/Manila",
  favicon_url: null,
  short_name: "Bading U.",
  brand_color: "#ff4f7b",
  default_mode: "system",
  tint_strength: "medium",
  tilt_cards: true,
  hero_heading: "This week at BU",
  featured_count: 2,
  default_view: "upcoming",
  announcement: "",
};
