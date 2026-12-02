import { expect, test } from "@playwright/test";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { NativeFixture, line, startTurn } from "./native-fixture.ts";

type FixtureServer = { listen(): Promise<unknown>; close(): Promise<void>; resolvedUrls: { local: string[] } | null };
let server: FixtureServer;
let url: string;
test.beforeAll(async () => {
  // Load the test server at runtime without pulling the bundler type graph into application tsc.
  const { createServer } = await import(createRequire(import.meta.url).resolve("vite"));
  server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL("../fixtures/host-workspace", import.meta.url)),
    server: { host: "127.0.0.1", port: 0, fs: { allow: [process.cwd()] } },
    esbuild: { jsx: "automatic" },
  });
  await server.listen();
  url = server.resolvedUrls!.local[0]!;
});
test.afterAll(async () => { await server?.close(); });

test("host results stay outside execution and use native or custom cards after history loads", async ({ page }) => {
  await page.goto(url + "?deliverables");
  const section = page.locator("[data-turn-deliverables]");
  const open = section.getByRole("button", { name: "Open Report", exact: true });
  await expect(section).toHaveCount(1);
  await expect(open).toBeVisible();
  await expect(section.locator("..")).toContainText("Report delivered.");
  await open.click();
  await expect(page.locator("[data-action]")).toHaveText("/reports/v1");
  await page.getByRole("button", { name: "Toggle delivery renderer" }).click();
  await expect(section.locator("[data-custom-delivery]")).toHaveAttribute("data-custom-delivery", "host-fixture-session:delivery-turn");
  await section.getByRole("button", { name: "Preview Report" }).click();
  await expect(page.locator("[data-action]")).toHaveText("/reports/v1");
  await expect(open).toHaveCount(0);
  await page.reload();
  await expect(open).toBeVisible();
  await expect(section).toHaveCount(1);
});

test("host sizing, sidebar, header, composer and explicit thread commands work together", async ({ page }) => {
  await page.goto(url);
  const workspace = page.locator(".open-agent-ui");
  await expect(workspace).toHaveCSS("height", "420px");
  await expect(page.getByRole("button", { name: "Host navigation", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Describe the operations goal" })).toBeVisible();
  await expect(page.locator("[data-sidebar-panel], [data-floating-sidebar]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Open navigation|Toggle navigation/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Host select second" }).click();
  await expect(page.locator("[data-selection]")).toHaveText("two");
  await expect(page.getByRole("heading", { name: "Second thread" })).toBeVisible();
  await page.getByRole("button", { name: "Host invalid select" }).click();
  await expect(page.locator("[data-action]")).toHaveText("false:1");
  await expect(page.locator("[data-selection]")).toHaveText("two");
  await page.getByRole("button", { name: "Host new thread" }).click();
  await expect(page.locator("[data-selection]")).not.toHaveText("two");
  await expect(workspace).toHaveCSS("height", "420px");
  await page.setViewportSize({ width: 400, height: 800 });
  await expect(page.locator("[data-sidebar-panel], [data-floating-sidebar]")).toHaveCount(0);
  await expect(workspace).toHaveCSS("height", "420px");
});

test("host composer extends file and model controls while preserving paste and user line breaks", async ({ page }) => {
  await page.goto(url + "?composer&scroll");
  const viewport = page.getByRole("log");
  const bubble = viewport.getByText("Details for turn 53");
  await expect(bubble).toHaveCSS("white-space", "pre-wrap");
  expect(await bubble.innerText()).toContain("\n\n- Details for turn 53");
  await page.getByRole("button", { name: "test-model", exact: true }).click();
  await expect(page.getByRole("button", { name: "other", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pick library asset" }).click();
  const attachments = page.locator("[data-composer-attachments]");
  await expect(attachments).toContainText("Stored report.txt");
  const input = page.getByRole("textbox", { name: "Describe the operations goal" });
  await input.evaluate((element) => {
    for (const kind of ["drop", "paste"]) {
      const data = new DataTransfer();
      data.items.add(new File(["payload"], `${kind}.txt`, { type: "text/plain" }));
      const options = { bubbles: true, cancelable: true };
      element.dispatchEvent(kind === "drop"
        ? new DragEvent(kind, { ...options, dataTransfer: data })
        : new ClipboardEvent(kind, { ...options, clipboardData: data }));
    }
  });
  await expect(attachments).toContainText("drop.txt");
  await expect(attachments).toContainText("paste.txt");
  await page.getByRole("button", { name: "Remove attachment: Stored report.txt" }).click();
  await expect(attachments).not.toContainText("Stored report.txt");
  await expect(page.getByRole("button", { name: "Add files", exact: true })).toBeVisible();

  await page.goto(url + "?new");
  await expect(page.getByRole("textbox", { name: "Describe the operations goal" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "What should we work on?" })).toBeVisible();
  await expect(page.getByText("Check the context", { exact: true })).toHaveCount(0);
});

test("historical page insertion keeps the position chosen while waiting on slow pages", async ({ page }) => {
  const viewport = page.getByRole("log");
  const readPosition = () => viewport.evaluate((element) => {
    const top = element.getBoundingClientRect().top;
    const row = [...element.querySelectorAll<HTMLElement>("[data-message-id]")]
      .find((message) => message.getBoundingClientRect().bottom > top);
    return { id: row?.dataset.messageId, offset: (row?.getBoundingClientRect().top ?? top) - top, scrollTop: element.scrollTop };
  });
  for (const width of [1280, 390]) {
    let arrivals = 0;
    let response = Promise.withResolvers<void>();
    await page.route("**/fixture-history-delay?*", async (route) => {
      arrivals++;
      await response.promise;
      await route.fulfill({ status: 204 });
    });
    await page.setViewportSize({ width, height: 780 });
    await page.goto(url + "?scroll");
    await expect(viewport.getByText("History reply 53", { exact: true })).toBeAttached();
    for (const loaded of [1, 2]) {
      await viewport.hover();
      const atBottom = await readPosition();
      await page.mouse.wheel(0, 195 - atBottom.scrollTop);
      await expect.poll(() => arrivals).toBe(loaded);
      const atRequest = await readPosition();
      await page.mouse.wheel(0, 470);
      await expect.poll(async () => (await readPosition()).scrollTop).toBeGreaterThan(390);
      const beforeInsert = await readPosition();
      expect(beforeInsert.id).not.toBe(atRequest.id);
      response.resolve();
      await expect(viewport.getByText(`History reply ${53 - 18 * loaded}`, { exact: true })).toBeAttached();
      await expect.poll(async () => (await readPosition()).id).toBe(beforeInsert.id);
      expect(Math.abs((await readPosition()).offset - beforeInsert.offset)).toBeLessThan(3);
      response = Promise.withResolvers<void>();
    }
    await page.unroute("**/fixture-history-delay?*");
  }
});

test("history fetches a deferred tool result only on expansion and retries a failed read", async ({ page }) => {
  let reads = 0;
  await page.route("**/fixture-tool-output?*", async (route) => {
    const query = new URL(route.request().url()).searchParams;
    expect([query.get("threadId"), query.get("eventId"), query.get("callId")]).toEqual(["one", "position:9:1", "read-notes"]);
    if (++reads === 1) await route.fulfill({ status: 503 });
    else await route.fulfill({ json: { output: "Result from archived notes." } });
  });
  await page.goto(url + "?tool-output");
  await expect(page.getByText("The notes are ready.")).toBeVisible();
  await page.getByRole("button", { name: /Worked for/ }).click();
  const tool = page.locator('[data-slot="tool-fallback-root"]');
  await expect(tool).toHaveCount(1);
  expect(reads).toBe(0);
  await tool.getByRole("button").click();
  await expect(tool.getByRole("alert")).toContainText("Could not load the tool result.");
  await tool.getByRole("button", { name: "Retry" }).click();
  await expect(tool.getByText("Result from archived notes.")).toBeVisible();
  expect(reads).toBe(2);
});

test("approval display overrides retain native actions, stopping state and error fallback", async ({ page }) => {
  await page.goto(url);
  const approval = page.locator("[data-agent-approval-takeover]");
  await expect(approval).toContainText("Host approval: host_invoke");
  await expect(approval).not.toContainText("raw-input");
  await approval.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.locator("[data-action]")).toHaveText("approve");
  await approval.getByRole("button", { name: "Deny", exact: true }).click();
  await expect(page.locator("[data-action]")).toHaveText("deny");
  await approval.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator("[data-action]")).toHaveText("stopped");
  await page.getByRole("button", { name: "Break display" }).click();
  await expect(approval).toContainText("Review this operation");
  await expect(approval.getByRole("button", { name: "Approve", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Set stopping" }).click();
  await expect(approval.getByRole("button", { name: "Approve", exact: true })).toBeDisabled();
  await expect(approval.getByRole("button", { name: "Deny", exact: true })).toBeDisabled();
});

test("direct Eve approvals advance on admission, recover on refresh and retry a refusal", async ({ page }) => {
  const fixture = new NativeFixture(page);
  fixture.seed(0, "one");
  const turnId = "approval-turn";
  const deliveryId = "canvas-write";
  const scope = { turnId };
  const titles = ["Review first canvas write", "Review second canvas write"];
  fixture.events.push(...startTurn(fixture.cursor, turnId, deliveryId, "Prepare two canvas writes"));
  fixture.events.push(...line(fixture.cursor, { type: "model.settled", scope, data: {
    runId: `${turnId}:run`, outcome: "completed", finishReason: "tool-calls",
  } }));
  for (const [index, prompt] of titles.entries()) {
    const callId = `write-${index}`;
    fixture.events.push(...line(fixture.cursor,
      { type: "call.requested", scope, data: {
        callId, owner: { runId: `${turnId}:run` }, capability: { kind: "tool", name: "host_invoke" },
        input: { capability: "canvas.node.put" },
      } },
      { type: "interaction.opened", scope, data: {
        interactionId: `approval-${index}`, subject: { callId }, request: { kind: "approval", prompt },
      } },
    ));
  }
  fixture.events.push(...line(fixture.cursor, { type: "turn.paused", data: {
    turnId, awaiting: [{ interactionId: "approval-0" }, { interactionId: "approval-1" }],
  } }));
  await fixture.install();
  await page.route("**/fixture-thread-collection", route => route.fulfill({ json: {
    ...fixture.collection,
    threads: fixture.collection.threads.map(thread => ({
      ...thread,
      events: fixture.events,
      session: { sessionId: fixture.sessionId, streamIndex: fixture.cursor },
      transcriptCoverage: { ...thread.transcriptCoverage, endIndex: fixture.cursor },
    })),
  } }));

  await page.goto(url + "?approvals");
  const approval = page.locator("[data-agent-approval-takeover]");
  const approve = approval.getByRole("button", { name: "Approve", exact: true });
  const deny = approval.getByRole("button", { name: "Deny", exact: true });
  const submit = async (index: number, optionId: string) => {
    const responseId = `response-${fixture.sendCount + 1}`;
    const post = page.waitForResponse(response =>
      response.url().endsWith(`/eve/v1/session/${fixture.sessionId}`) && response.request().method() === "POST");
    await (optionId === "approve" ? approve : deny).click();
    expect((await post).ok()).toBe(true);
    expect(fixture.sends.at(-1)?.answers).toEqual([{ interactionId: `approval-${index}`, optionId }]);
    await fixture.publish(line(fixture.cursor,
      { type: "delivery.admitted", data: { deliveryId: `delivery-${fixture.sendCount}`, source: { channel: "eve" } } },
      { type: "response.submitted", scope, data: {
        responseId, deliveryId: `delivery-${fixture.sendCount}`, interactionId: `approval-${index}`, value: { optionId },
      } },
    ));
    return responseId;
  };

  await expect(approval).toContainText(titles[0]!);
  const first = await submit(0, "approve");
  // Replay a submitted response without the policy decision durably present.
  await page.reload();
  await expect(approval).toContainText(titles[0]!);
  await fixture.publish(line(fixture.cursor, { type: "response.admitted", scope, data: { responseId: first } }));
  await expect(approval).toContainText(titles[1]!);
  expect(fixture.sendCount).toBe(1);
  await page.reload();
  await expect(approval).toContainText(titles[1]!);

  const refused = await submit(1, "approve");
  await fixture.publish(line(fixture.cursor, { type: "response.settled", scope, data: {
    responseId: refused, outcome: "refused", reason: "Policy declined the submitted response",
  } }));
  const failed = await submit(1, "deny");
  await fixture.publish(line(fixture.cursor, { type: "response.admitted", scope, data: { responseId: failed } }));
  await expect(approval).toHaveCount(0);
  const composer = page.getByRole("textbox", { name: "Describe the operations goal" });
  await expect(composer).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeEnabled();
  await fixture.publish(line(fixture.cursor, { type: "response.settled", scope, data: { responseId: failed, outcome: "failed" } }));
  await expect(approval).toContainText(titles[1]!);
  const last = await submit(1, "deny");
  await fixture.publish(line(fixture.cursor, { type: "response.admitted", scope, data: { responseId: last } }));
  await fixture.publish(line(fixture.cursor,
    { type: "interaction.settled", scope, data: { interactionId: "approval-0", outcome: "accepted", response: { optionId: "approve" } } },
    { type: "interaction.settled", scope, data: { interactionId: "approval-1", outcome: "declined", response: { optionId: "deny" } } },
    { type: "response.settled", scope, data: { responseId: first, outcome: "applied" } },
    { type: "response.settled", scope, data: { responseId: last, outcome: "applied" } },
    { type: "call.settled", scope, data: { callId: "write-0", outcome: "completed" } },
    { type: "call.settled", scope, data: { callId: "write-1", outcome: "rejected" } },
    { type: "turn.settled", data: { turnId, outcome: "completed" } },
    { type: "delivery.settled", data: { deliveryId, turnId, outcome: "handled" } },
  ));
  await expect(composer).toHaveAttribute("aria-disabled", "false");
  expect(fixture.sendCount).toBe(4);
});

test("context usage shows recorded input and clears the reading when switching threads", async ({ page }) => {
  await page.goto(url);
  await expect(page.locator("[data-selection]")).toHaveText("one");
  const trigger = page.locator('[data-slot="context-display-trigger"]');
  const panel = page.getByRole("tooltip", { includeHidden: false });
  await trigger.hover();
  await expect(panel).toContainText("32.1k of 100k");
  await expect(panel).toContainText("Cumulative session usage");
  await expect(panel).toContainText("Total input");
  await expect(panel).toContainText("Of input, cache read");

  await page.getByRole("button", { name: "Host select second" }).click();
  await expect(page.locator("[data-selection]")).toHaveText("two");
  await trigger.hover();
  await expect(panel).toContainText("– of 100k");
  await expect(panel).not.toContainText("Total input");

  await page.getByRole("button", { name: "Host select first" }).click();
  await trigger.hover();
  await expect(panel).toContainText("32.1k of 100k");

  await page.goto(new URL("?paged", url).href);
  await expect(page.locator("[data-selection]")).toHaveText("one");
  await trigger.hover();
  await expect(panel).toContainText("32.1k of 100k");
  await expect(panel).toContainText("Usage for loaded history");
});
