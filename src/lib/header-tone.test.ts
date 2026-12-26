import { describe, expect, it } from "vitest";

import { headerFlatFor, headerToneFor } from "./header-tone";
import { hrefOf } from "./links";
import { telHref } from "./contact";

const page = (slices: unknown[]) => ({ data: { slices } }) as never;

describe("headerToneFor and headerFlatFor", () => {
  const headerOf = (doc: Parameters<typeof headerToneFor>[0]) => ({
    tone: headerToneFor(doc),
    flat: headerFlatFor(doc),
  });
  const photo = {
    url: "https://images.prismic.io/x/hero.jpg",
    dimensions: { width: 1, height: 1 },
  };
  const hero = (primary: Record<string, unknown>) =>
    headerOf(page([{ slice_type: "page_hero", primary }]));

  it("is light over a light-text hero", () => {
    expect(hero({ text_tone: "light" }).tone).toBe("light");
  });

  it("is dark over a dark-text photo hero and on a page with no hero", () => {
    expect(hero({ text_tone: "dark", background_image: photo }).tone).toBe("dark");
    expect(headerOf(page([{ slice_type: "statement", primary: {} }])).tone).toBe("dark");
    expect(headerOf(page([])).tone).toBe("dark");
  });

  it("is light over a solid hero whatever its text_tone, as the hero's own text is", () => {
    for (const background of ["primary", "teal"])
      expect(hero({ background, text_tone: "dark", background_image: photo }).tone).toBe("light");
    expect(hero({ background: "photo", text_tone: "dark", background_image: {} }).tone).toBe(
      "light",
    );
  });

  it("asks for no hover fade over a teal hero only", () => {
    expect(hero({ background: "teal", text_tone: "light" }).flat).toBe(true);
    expect(hero({ background: "primary", text_tone: "light" }).flat).toBe(false);
    expect(headerOf(page([])).flat).toBe(false);
  });
});

describe("hrefOf", () => {
  it("resolves web, document and empty links", () => {
    expect(hrefOf({ link_type: "Web", url: "tel:3105707278" } as never)).toBe("tel:3105707278");
    expect(
      hrefOf({
        link_type: "Document",
        id: "x",
        type: "page",
        uid: "contact",
        isBroken: false,
      } as never),
    ).toBe("/contact");
    expect(hrefOf({ link_type: "Any" } as never)).toBeNull();
  });
});

describe("telHref", () => {
  it("keeps only the digits", () => {
    expect(telHref("310.570.7278")).toBe("tel:3105707278");
  });
});
