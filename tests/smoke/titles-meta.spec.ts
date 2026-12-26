import { test, expect } from "@playwright/test";
import { smokeRoutes } from "./routes";

// Every page a visitor (or a search engine) can land on has its own <title> and
// meta description, and no two pages share either. This is the rule the
// cockpit's nightly browser audit holds the live site to ("page titles or meta
// descriptions missing or duplicated"): /privacy shipped with no description,
// or with the site default that the home page also carries, because it is a
// code route with no Prismic meta fields, and only the cockpit noticed
// (reddoor-workspace P1-160). It reads the server-rendered head, which is what
// a crawler sees, so it needs no hydration wait.

const pages = smokeRoutes.filter((r) => (r.expectStatus ?? 200) === 200);

type Head = { path: string; title: string; description: string };

/** A tag's attributes: a quoted value may hold `>`, which Svelte does not escape. */
const ATTRS = `(?:[^>"]|"[^"]*")*`;
const DESCRIPTION_TAG = new RegExp(`<meta\\s${ATTRS}name="description"${ATTRS}>`, "i");

function headOf(path: string, html: string): Head {
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? "";
  const tag = DESCRIPTION_TAG.exec(html)?.[0] ?? "";
  const description = /\scontent="([^"]*)"/i.exec(tag)?.[1]?.trim() ?? "";
  return { path, title, description };
}

/** Missing values, and values two pages share. Case and spacing do not make
 *  two titles different: nobody reading search results could tell them apart. */
function problemsIn(heads: Head[]) {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const { path, title, description } of heads) {
    if (!title) problems.push(`${path}: empty title`);
    if (!description) problems.push(`${path}: missing meta description`);
    for (const [kind, value] of [
      ["title", title],
      ["description", description],
    ]) {
      if (!value) continue;
      const key = `${kind}: ${value.toLowerCase().replace(/\s+/g, " ")}`;
      const other = seen.get(key);
      if (other) problems.push(`duplicate ${kind} "${value}": ${other} + ${path}`);
      else seen.set(key, path);
    }
  }
  return problems;
}

test("the check reads a whole description and catches near-duplicates", { tag: "@smoke" }, () => {
  const html =
    '<title>Projects</title><meta charset="utf-8"/><meta content="3 > 2 rooms" name="description"/>';
  expect(headOf("/a", html)).toEqual({ path: "/a", title: "Projects", description: "3 > 2 rooms" });
  const page = (path: string, title: string) => ({ path, title, description: path });
  expect(problemsIn([page("/a", "Our Projects"), page("/b", "our  projects")])).toHaveLength(1);
  expect(problemsIn([page("/a", "Projects"), page("/b", "Contact")])).toEqual([]);
  expect(problemsIn([{ path: "/a", title: "", description: "" }])).toHaveLength(2);
});

test(
  "every page has a title and a meta description, and no two pages share either",
  { tag: "@smoke" },
  async ({ request }) => {
    const heads: Head[] = [];
    for (const route of pages) {
      const response = await request.get(route.path);
      expect(response.status(), `HTTP status for ${route.path}`).toBe(200);
      heads.push(headOf(route.path, await response.text()));
    }
    expect(
      heads.map((h) => h.path),
      "pages checked",
    ).toContain("/privacy");
    expect(problemsIn(heads)).toEqual([]);
  },
);
