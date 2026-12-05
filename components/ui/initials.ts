/* Initials colors, as in the preview (L.colorFor): a stable color per name. Plain module (server + client). */
const PALETTE = ["#6d5bd0", "#d0644a", "#3a8f6e", "#c08a1e", "#3f7fd0", "#b0507e", "#4b8a9a", "#7c6f5c"];

export function colorFor(name: string): string {
  return PALETTE[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % PALETTE.length];
}

export function initials(name: string): string {
  return (
    (name || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?"
  );
}
