import {
  NotFoundError,
  ParsingError,
  PreviewTokenExpiredError,
  PrismicError,
  RefNotFoundError,
  RepositoryNotFoundError,
} from "@prismicio/client";
import { describe, expect, it, vi } from "vitest";

const resolvePreviewURL = vi.hoisted(() =>
  vi.fn(
    async (args: { defaultURL: string; linkResolver?: (doc: unknown) => string | null }) =>
      args.linkResolver?.({ type: "project", uid: "palos-verdes-cove" }) ?? args.defaultURL,
  ),
);

vi.mock("$lib/prismicio", async () => {
  const actual = await vi.importActual<typeof import("$lib/prismicio")>("$lib/prismicio");
  return { ...actual, createClient: () => ({ resolvePreviewURL }) };
});

const { GET } = await import("./+server");

describe("GET /api/preview", () => {
  it("sends an editor to the previewed document's own route, not the home page", async () => {
    const cookies = { set: vi.fn() };
    const response = await GET({
      fetch: globalThis.fetch,
      request: new Request("https://example.com/api/preview?token=abc&documentId=X"),
      cookies,
    } as never);
    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe("/preview/projects/palos-verdes-cove");
    expect(cookies.set).toHaveBeenCalledWith("io.prismic.preview", "abc", expect.anything());
  });

  const preview = (query: string) => {
    const cookies = { set: vi.fn() };
    const response = GET({
      fetch: globalThis.fetch,
      request: new Request(`https://example.com/api/preview?${query}`),
      cookies,
    } as never);
    return { response, cookies };
  };

  it.each([
    ["an unknown token", new RefNotFoundError("Ref not found", "", {} as never)],
    ["an expired token", new PreviewTokenExpiredError("expired", "", {} as never)],
    ["a backslash in documentId", new ParsingError("unexpected", "", {} as never)],
    ["a document that is gone", new NotFoundError("No documents were returned", "", undefined)],
  ])("answers 400, and sets no cookie, for %s", async (_, refusal) => {
    resolvePreviewURL.mockRejectedValueOnce(refusal);
    const { response, cookies } = preview("token=x&documentId=foo%5C");
    await expect(response).rejects.toMatchObject({ status: 400 });
    expect(cookies.set).not.toHaveBeenCalled();
  });

  it.each([
    ["a misconfigured repository", new RepositoryNotFoundError("no repository", "", undefined)],
    ["an unexpected Prismic response", new PrismicError("bad gateway", "", undefined)],
    ["a failed request", new TypeError("fetch failed")],
  ])("does not blame the link for %s", async (_, failure) => {
    resolvePreviewURL.mockRejectedValueOnce(failure);
    await expect(preview("token=x&documentId=foo").response).rejects.toBe(failure);
  });
});
