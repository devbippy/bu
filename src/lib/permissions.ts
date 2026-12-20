import type { CalEvent, Profile, Settings } from "./types";

export const isAdmin = (me: Profile | null) => me?.role === "admin";
export const isContributor = (me: Profile | null) => me?.role === "contributor" || me?.role === "admin";

/** Can this user open the "add event" form at all? */
export function canSubmit(me: Profile | null, s: Settings): boolean {
  if (!me) return false;
  return isContributor(me) || s.allow_member_submissions;
}

/** Will a new event from this user publish immediately? */
export function publishesDirectly(me: Profile | null, s: Settings): boolean {
  if (isAdmin(me)) return true;
  return me?.role === "contributor" && s.contributors_auto_publish;
}

export function canEdit(me: Profile | null, e: CalEvent): boolean {
  if (!me) return false;
  if (isAdmin(me)) return true;
  if (e.created_by !== me.id) return false;
  // Plain members may only touch their own submissions while they wait for review.
  return isContributor(me) || e.status !== "approved";
}

export const canDelete = canEdit;

export function canSee(me: Profile | null, e: CalEvent): boolean {
  if (isAdmin(me)) return true;
  if (me && e.created_by === me.id) return true;
  if (e.status !== "approved") return false;
  if (e.visibility === "everyone") return true;
  return !!me && e.visible_roles.some((r) => me.discord_roles.includes(r));
}

export const ROLE_LABEL: Record<Profile["role"], string> = {
  member: "Member",
  contributor: "Contributor",
  admin: "Admin / Mod",
};
