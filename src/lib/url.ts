/**
 * Only let real web links become clickable. Event fields are typed by members, and a
 * "javascript:" link could otherwise run code as whoever clicks it (e.g. a mod reviewing).
 */
export function safeHref(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const u = url.trim();
  return /^https?:\/\//i.test(u) ? u : undefined;
}
