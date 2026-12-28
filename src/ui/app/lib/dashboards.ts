import { documentsClient } from "@dynatrace-sdk/client-document";
import { executeDql } from "./dql";
import { extractTiles, type DashTile } from "./tiles";

export interface DashInfo { id: string; name: string; owner?: string }

export async function listDashboards(): Promise<DashInfo[]> {
  const out: DashInfo[] = [];
  let pageKey: string | undefined;
  do {
    const r = await documentsClient.listDocuments(pageKey ? { pageKey } : { filter: "type == 'dashboard'", pageSize: 200 });
    for (const d of r.documents) if (d.type === "dashboard") out.push({ id: d.id, name: d.name, owner: d.owner });
    pageKey = r.nextPageKey;
  } while (pageKey && out.length < 2000);
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadDashboardTiles(id: string): Promise<DashTile[]> {
  const bin = await documentsClient.downloadDocumentContent({ id });
  return extractTiles(await bin.get("json"));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Billed query scan attributed to this dashboard over the last 30 days (best effort, via client.source). */
export async function loadDashboardHistory(id: string): Promise<{ logsGiB: number; tracesGiB: number }> {
  if (!UUID.test(id)) return { logsGiB: 0, tracesGiB: 0 };
  const result = await executeDql({
    query: `fetch dt.system.events, from: -30d
| filter event.kind == "BILLING_USAGE_EVENT"
| filter in(event.type, {"Log Management & Analytics - Query", "Traces - Query"})
| dedup {event.id, event.type}
| filter contains(toString(client.source), "${id}")
| summarize bytes = sum(toDouble(billed_bytes)), by: {event.type}`,
    maxResultRecords: 10,
  });
  const g = (t: string) => Number(result.records.find((r) => r?.["event.type"] === t)?.bytes ?? 0) / 1024 ** 3;
  return { logsGiB: g("Log Management & Analytics - Query"), tracesGiB: g("Traces - Query") };
}
