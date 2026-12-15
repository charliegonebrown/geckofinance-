/** Small display helpers that are safe to use in client components. */

/** "Backpack Securities" -> "Backpack", "Backed Finance" -> "Backed"; keeps short names as-is. */
export function shortIssuer(name: string | null | undefined): string | null {
  if (!name) return null;
  return name.replace(/\s+(Securities|Finance|Financial|Inc\.?|Ltd\.?|LLC|AG|SA|Labs|Protocol)$/i, "").trim() || name;
}
