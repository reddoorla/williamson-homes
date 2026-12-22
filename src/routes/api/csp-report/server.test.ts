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
  // second read threw "Body has already been read": a 500 for any sender.
  it("answers 204, not 500, when the body is not JSON", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await post("not json");
    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledWith("[csp-report]", '"not json"');
  });

  it("answers 204 for an empty body", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await post(undefined)).status).toBe(204);
  });

  it("logs at most 8 KB of an oversized body", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await post("x".repeat(20_000));
    expect(response.status).toBe(204);
    const logged = warn.mock.calls[0][1] as string;
    expect(logged.length).toBeLessThanOrEqual(8192 + 2);
  });
});
