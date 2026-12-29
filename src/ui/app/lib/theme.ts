/** Light text means the host (Dynatrace) is in dark mode. Takes a CSS colour as returned by getComputedStyle ("rgb(…)" / "rgba(…)"). */
export function themeFromTextColor(css: string): "dark" | "light" {
  const m = css.match(/\d+(\.\d+)?/g);
  if (!m || m.length < 3) return "light";
  const [r, g, b] = m.map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? "dark" : "light";
}
