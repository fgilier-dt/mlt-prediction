import { bytesToGiB } from "./pricing";
import { executeDql } from "./dql";

/**
 * Runs a DQL query once and returns the GiB Grail scanned for it.
 * NOTE: the measurement run itself is billed like any other query.
 */
export async function measureScannedGiB(query: string, timeframeHours: number): Promise<number> {
  const end = new Date();
  const start = new Date(end.getTime() - timeframeHours * 3600_000);
  const result = await executeDql({
    query,
    defaultTimeframeStart: start.toISOString(),
    defaultTimeframeEnd: end.toISOString(),
    maxResultRecords: 1,
  });
  const bytes = result.metadata?.grail?.scannedBytes;
  if (bytes === undefined) throw new Error("Grail did not return scannedBytes for this query");
  return bytesToGiB(bytes);
}
