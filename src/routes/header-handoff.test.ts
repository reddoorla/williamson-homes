import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import SiteHeader from "$lib/components/SiteHeader.svelte";

vi.setConfig({ testTimeout: 60_000 });

// The page's opening hero sets the header's tone and hover, by way of the
// loader and `page.data`. Dropping either hand-off leaves the header on its
// defaults, which are unreadable over a teal hero.
const state = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock("$app/navigation", () => ({ afterNavigate: vi.fn(), beforeNavigate: vi.fn() }));
vi.mock("$app/state", () => ({
  page: {
    get data() {
      return state.data;
    },
    url: new URL("https://example.com/"),
    params: {},
    status: 200,
  },
}));
vi.mock("$lib/prismicio", () => ({
  isPlaceholderRepo: false,
  repositoryName: "test",
  createClient: () => ({}),
}));
vi.mock("$lib/projects", () => ({ loadProjectCards: async () => [] }));
vi.mock("$lib/page-load", () => ({
  loadPage: async () => ({
    page: {
      data: {
        slices: [{ slice_type: "page_hero", primary: { background: "teal", text_tone: "light" } }],
      },
    },
  }),
}));

const headerOf = (container: Element) => container.querySelector("header[data-tone]")!.outerHTML;

afterEach(() => cleanup());

const loaders = {
  "the home page": () => import("./[[preview=preview]]/+page.server"),
  "a page by uid": () => import("./[[preview=preview]]/[uid]/+page.server"),
};

it.each(Object.entries(loaders))("%s hands its hero's header to the layout", async (_, module) => {
  const { load } = await module();
  state.data = (await load({ params: { uid: "contact" } } as never)) as never;
  const { default: Layout } = await import("./+layout.svelte");
  const children = createRawSnippet(() => ({ render: () => "<p>page</p>" }));
  const shown = headerOf(render(Layout, { data: { isPreviewSession: false }, children }).container);

  const rendered = (props: object) => headerOf(render(SiteHeader, { props }).container);
  expect(shown).toBe(rendered({ tone: "light", flat: true }));
  expect(shown, "control: `flat` changes the header").not.toBe(rendered({ tone: "light" }));
});
