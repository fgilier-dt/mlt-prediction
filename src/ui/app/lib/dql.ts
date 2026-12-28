import { queryExecutionClient } from "@dynatrace-sdk/client-query";

export interface DqlBody {
  query: string;
  defaultTimeframeStart?: string;
  defaultTimeframeEnd?: string;
  maxResultRecords?: number;
}

/** Runs a DQL query to completion and returns its result (records + metadata). */
export async function executeDql(body: DqlBody) {
  const started = await queryExecutionClient.queryExecute({ body: { requestTimeoutMilliseconds: 30_000, ...body } });
  let result = started.result;
  const token = started.requestToken;
  while (!result && token) {
    const p = await queryExecutionClient.queryPoll({ requestToken: token });
    if (p.state === "FAILED" || p.state === "CANCELLED") throw new Error(`Query ${p.state}`);
    result = p.result;
    if (!result) await new Promise((r) => setTimeout(r, 500));
  }
  if (!result) throw new Error("The query returned no result");
  return result;
}
