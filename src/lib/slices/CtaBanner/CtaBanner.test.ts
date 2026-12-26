import { describe, expect, it, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import {
  contrast,
  ground,
  over,
  own,
  painted,
  type Paint,
  type Rgb,
} from "../../../test-support/paint";
import CtaBanner from "./index.svelte";

afterEach(() => cleanup());

const heading = [{ type: "heading2", text: "Ready to start your project?", spans: [] }];
const link = { link_type: "Web", url: "https://example.com" };

const makeSlice = (primary: Record<string, unknown> = {}) =>
  ({
    slice_type: "cta_banner",
    variation: "default",
    primary: {
      heading,
      buttonLabel: "Talk with us",
      buttonLink: link,
      background: "light",
      ...primary,
    },
    items: [],
  }) as never;

describe("CtaBanner slice", () => {
  it("renders the heading and the CTA as an anchor", () => {
    const { container, getByRole } = render(CtaBanner, {
      props: { slice: makeSlice() },
    });

    expect(getByRole("heading", { level: 2 }).textContent).toContain(
      "Ready to start your project?",
    );
    const cta = getByRole("link", { name: "Talk with us" });
    expect(cta.tagName).toBe("A");
    expect(cta.getAttribute("href")).toBe("https://example.com");
    // A navigating CTA is an <a>, never a <button> nested inside one.
    expect(cta.querySelector("button")).toBeNull();
    expect(container.querySelector('[data-slice-type="cta_banner"]')).not.toBeNull();
  });

  it("paints the selected ground, and keeps the heading and the CTA legible on each", () => {
    const grounds: Record<string, Rgb | undefined> = {};
    for (const background of ["light", "dark", "white"]) {
      const { getByRole, unmount } = render(CtaBanner, {
        props: { slice: makeSlice({ background }) },
      });
      const heading = getByRole("heading", { level: 2 });
      const cta = getByRole("link", { name: "Talk with us" });
      const behind = ground(cta.parentElement);
      grounds[background] = behind?.rgb;
      const pairs: [string, Paint | undefined, Paint | undefined, number][] = [
        ["heading", painted(heading, "text"), ground(heading), 4.5],
        ["CTA label", painted(cta, "text"), ground(cta), 4.5],
      ];
      // WCAG 1.4.11: the outline, or the CTA's own fill, is what draws the
      // button. With neither it is a text link, and its label is the measure.
      const outline =
        own(cta, "border") ??
        (cta.classList.contains("border-current") ? painted(cta, "text") : own(cta, "bg"));
      if (outline) pairs.push(["CTA outline", outline, behind, 3]);
      for (const [what, fg, bg, floor] of pairs) {
        const label = `${what} on the ${background} ground: ${fg?.cls} on ${bg?.cls}`;
        expect(fg?.rgb && fg.alpha !== undefined && bg?.rgb, `${label} is unmeasured`).toBeTruthy();
        expect(
          contrast(over(fg!.rgb!, fg!.alpha!, bg!.rgb!), bg!.rgb!),
          label,
        ).toBeGreaterThanOrEqual(floor);
      }
      unmount();
    }
    expect(grounds.dark).not.toEqual(grounds.light);
  });

  it("omits the CTA when the link or the label is missing", () => {
    const { container: noLabel } = render(CtaBanner, {
      props: { slice: makeSlice({ buttonLabel: "" }) },
    });
    expect(noLabel.querySelector(`a[href="${link.url}"]`)).toBeNull();
    cleanup();

    const { container: noLink } = render(CtaBanner, {
      props: { slice: makeSlice({ buttonLink: null }) },
    });
    expect(noLink.textContent).not.toContain("Talk with us");
  });
});
