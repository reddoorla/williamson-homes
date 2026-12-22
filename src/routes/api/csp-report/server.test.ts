import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./+server";

type Event = Parameters<typeof POST>[0];

function post(body: string | undefined, contentType = "application/csp-report") {
  const request = new Request("https://example.test/api/csp-report", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
  return POST({ request } as Event);
}

describe("POST /api/csp-report", () => {
  afterEach(() => vi.restoreAllMocks());

  it("answers 204 and logs the report when the body is JSON", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await post(JSON.stringify({ "csp-report": { "blocked-uri": "x" } }));
    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledWith("[csp-report]", '{"csp-report":{"blocked-uri":"x"}}');
  });

  // The body used to be read twice (json(), then text() in the catch), and the
  // second read threw "Body has already been read": a 500.
  it("answers 204, not 500, when the body is not JSON", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await post("not json");
    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledWith("[csp-report]", '"not json"');
  });

  // An empty-string body and no body at all both read as the empty string.
  it.each([
    ["an empty string", ""],
    ["no body", undefined],
  ])("answers 204 and logs an empty report for %s", async (_name, body) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await post(body)).status).toBe(204);
    expect(warn).toHaveBeenCalledWith("[csp-report]", '""');
  });

  // A batched `application/reports+json` body can run to tens of KB; it is
  // logged whole and as JSON, as it was before the fix.
  it("logs a large batched report whole, as JSON", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const batch = Array.from({ length: 40 }, (_, n) => ({
      type: "csp-violation",
      body: { blockedURL: `https://example.test/${n}`, sample: "x".repeat(400) },
    }));
    const response = await post(JSON.stringify(batch), "application/reports+json");
    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledWith("[csp-report]", JSON.stringify(batch));
  });
});
