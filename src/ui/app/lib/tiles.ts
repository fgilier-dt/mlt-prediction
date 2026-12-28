export type TileSignal = "logs" | "traces" | "none" | "other";
export interface DashTile { id: string; name: string; dql: string; signal: TileSignal; scannedGiB: number; hasVariables: boolean }

/** Which Grail data does this DQL scan, for pricing purposes. */
export function detectSignal(dql: string): TileSignal {
  const q = dql.replace(/\/\/.*$/gm, "").trim().toLowerCase();
  if (/^fetch\s+logs\b/.test(q)) return "logs";
  if (/^fetch\s+(spans|traces)\b/.test(q)) return "traces";
  if (/^(timeseries|metrics)\b/.test(q)) return "none"; // metric queries are not billed
  return "other";
}

/** Data tiles of a dashboard document. */
export function extractTiles(content: any): DashTile[] {
  const raw = content?.tiles;
  const entries: [string, any][] = Array.isArray(raw) ? raw.map((t, i) => [String(i), t]) : Object.entries(raw ?? {});
  return entries
    .filter(([, t]) => t && t.type === "data" && typeof t.query === "string" && t.query.trim())
    .map(([id, t]) => ({
      id, name: String(t.title || `Tile ${id}`), dql: t.query, signal: detectSignal(t.query), scannedGiB: 0,
      hasVariables: /\$[A-Za-z_]/.test(t.query),
    }));
}

