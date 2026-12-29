import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { contrast, paint, type Rgb } from "./test-support/paint";

// Focus styling in this template is opt-in per component: the buttons on the
// fixtures page carry their own rings and everything else falls back to the
// UA's 1px hairline, which is invisible on a dark nav or over a photo hero
// (WCAG 2.4.7). There was no floor at all — `grep -a "focus-visible" src/app.css`
// returned nothing. This asserts the floor exists, since a CSS cascade rule is
// not reachable from jsdom, which resolves no stylesheets.
// Resolved from the project root, not `import.meta.url`: under the jsdom
// environment vite serves this module over http, so `new URL(..., import.meta.url)`
// is not a file: URL and readFileSync rejects it.
const css = readFileSync(resolve(process.cwd(), "src/app.css"), "utf-8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

const names = (selector: string, el: string) =>
  new RegExp(`(?:^|[(,\\s])${el.replace(/[[\]]/g, "\\$&")}(?=[,):[\\s]|$)`).test(selector);

/** The floor: the `:focus-visible` rule whose selector names plain `a` and
 *  `button`, read from the rule itself rather than the comment above it. */
const floor = [...css.matchAll(/([^{};]+):focus-visible\s*\{([^}]*)\}/g)]
  .map((m) => ({ selector: m[1].trim(), body: m[2] }))
  .find(({ selector }) => ["a", "button"].every((el) => names(selector, el)));

describe("the keyboard-focus floor", () => {
  it("gives every interactive element a visible outline on :focus-visible", () => {
    expect(floor, "no :focus-visible floor over a and button in app.css").toBeDefined();
    for (const el of ["a", "button", "summary", "[tabindex]"]) {
      expect(names(floor!.selector, el), `the floor does not cover ${el}`).toBe(true);
    }
    const style =
      /(?<![\w-])outline(?:-style)?:[^;]*?\b(none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset|auto)\b/.exec(
        floor!.body,
      )?.[1];
    expect(style, "the floor's outline has no style, so it draws nothing").toBeDefined();
    expect(["none", "hidden"]).not.toContain(style);
    expect(floor!.body).not.toMatch(/(?<![\w-])outline(?:-width)?:\s*0(?![.\d])/);
  });

  // `:where()` contributes ZERO specificity, so the floor weighs one
  // pseudo-class and every authored `focus-visible:ring-*` still wins twice
  // over — higher specificity AND a later cascade layer. Written as a bare
  // selector it would outrank the utilities it is meant to sit under.
  it("is written with :where() so authored rings still win", () => {
    expect(floor?.selector).toMatch(/^:where\(.*\)$/);
  });

  it("is never stripped on hover", () => {
    expect(css).not.toMatch(
      /:hover[^{]*\{[^}]*outline(?:-style|-width)?:\s*(?:0(?![.\d])|none\b|hidden\b)/,
    );
  });

  // The ring sits outside the element, on whatever ground its container
  // paints, so it is two bands: one of them has to show on each ground
  // (WCAG 1.4.11). The grounds are the ones the markup uses, so a new
  // `bg-<token>` is measured without being listed here (not `bg-[#…]` or
  // `bg-<token>/50`).
  it("reaches 3:1 on every ground the markup paints", () => {
    const colourIn = (property: string): Rgb => {
      const value = new RegExp(`(?<![\\w-])${property}:([^;]*)`).exec(floor!.body)?.[1] ?? "";
      const token = /var\(--color-([a-z0-9-]+)\)/.exec(value)?.[1];
      const rgb = paint(`text-${token}`, "text")?.rgb;
      expect(rgb, `the ring's ${property} names no theme colour`).toBeDefined();
      return rgb!;
    };
    const bands = [colourIn("outline"), colourIn("box-shadow")];

    // Both bands are drawn: the white one has a width, and the outline starts
    // outside it rather than on top of it.
    const spread = Number(/box-shadow:\s*0 0 0 (\d+)px/.exec(floor!.body)?.[1]);
    const offset = Number(/outline-offset:\s*(\d+)px/.exec(floor!.body)?.[1]);
    expect(spread, "the white band has no width").toBeGreaterThan(0);
    expect(offset, "the outline covers the white band").toBeGreaterThanOrEqual(spread);

    const grounds = new Map<string, Rgb | undefined>();
    for (const file of readdirSync(resolve(process.cwd(), "src"), {
      recursive: true,
      encoding: "utf8",
    }).filter((f) => f.endsWith(".svelte"))) {
      const markup = readFileSync(resolve(process.cwd(), "src", file), "utf8");
      for (const [cls] of markup.matchAll(/(?<![\w:/-])bg-[a-z][a-z0-9-]*(?![\w/[-])/g)) {
        const fill = paint(cls, "bg");
        if (fill && fill.alpha !== 0) grounds.set(cls, fill.rgb);
      }
    }
    for (const cls of ["bg-primary", "bg-secondary", "bg-teal", "bg-white", "bg-light"])
      expect([...grounds.keys()]).toContain(cls);
    for (const [cls, rgb] of grounds) {
      expect(rgb, `${cls} is unmeasured`).toBeDefined();
      expect(
        Math.max(...bands.map((band) => contrast(band, rgb!))),
        `the focus ring on ${cls}`,
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
