import { createAgentRunClient } from "@oworker/open-agent-client";
import type { StartAgentRunRequest } from "@oworker/open-agent-contracts/agent-run";

export async function startAndObserve(input: {
  baseUrl: string;
  getAccessToken: () => Promise<string>;
  request: StartAgentRunRequest;
  signal: AbortSignal;
}) {
  const client = createAgentRunClient(input);
  const { run: accepted } = await client.start(input.request, { signal: input.signal });
  let run = accepted;
  let after = 0;
  while (["submitting", "running"].includes(run.status)) {
    const page = await client.events(run.runId, after, { signal: input.signal });
    for (const event of page.events) console.log(event.sequence, event.type);
    after = page.nextCursor;
    run = page.run;
    if (!["submitting", "running"].includes(run.status)) break;
    await new Promise<void>((resolve, reject) => {
      input.signal.throwIfAborted();
      const onAbort = () => { clearTimeout(timer); reject(input.signal.reason); };
      const timer = setTimeout(() => {
        input.signal.removeEventListener("abort", onAbort); resolve();
      }, 500);
      input.signal.addEventListener("abort", onAbort, { once: true });
    });
  }
  // waiting-input / waiting-authorization 交由调用方收集输入；它们不是失败。
  return { client, run, after };
}
