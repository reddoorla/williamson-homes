import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import Field from "./Field.svelte";
import { contrast, over, paint, parse, NAMED, type Paint } from "../../test-support/paint";

afterEach(() => cleanup());

describe("Field", () => {
  it("renders a label associated with the input", () => {
    const { getByLabelText } = render(Field, { name: "email", label: "Email" });
    const input = getByLabelText("Email") as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.tagName).toBe("INPUT");
    expect(input.name).toBe("email");
  });

  it("marks required fields with aria + visible indicator", () => {
    const { getByLabelText, getByText } = render(Field, {
      name: "email",
      label: "Email",
      required: true,
    });
    const input = getByLabelText(/Email/) as HTMLInputElement;
    expect(input.required).toBe(true);
    expect(getByText("(required)")).toBeTruthy();
  });

  it("links description via aria-describedby", () => {
    const { getByLabelText, getByText } = render(Field, {
      name: "email",
      label: "Email",
      description: "We never share it.",
    });
    const input = getByLabelText("Email") as HTMLInputElement;
    const description = getByText("We never share it.");
    expect(input.getAttribute("aria-describedby")).toContain(description.id);
  });

  it("links error via aria-describedby and sets aria-invalid", () => {
    const { getByLabelText, getByRole } = render(Field, {
      name: "email",
      label: "Email",
      error: "Required",
    });
    const input = getByLabelText("Email") as HTMLInputElement;
    const alert = getByRole("alert");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toContain(alert.id);
    expect(alert.textContent).toBe("Required");
  });

  it("renders a textarea when type=textarea", () => {
    const { getByLabelText } = render(Field, {
      name: "msg",
      label: "Message",
      type: "textarea",
    });
    const textarea = getByLabelText("Message") as HTMLTextAreaElement;
    expect(textarea.tagName).toBe("TEXTAREA");
  });
});

// The control's skin, which had two defects a class list cannot show you.
describe("Field styling", () => {
  it("draws a resting border that clears the 3:1 non-text minimum on every light ground", () => {
    // WCAG 1.4.11 wants 3:1 for a control's boundary. The first border was the
    // template's `--color-light` (#e5e7eb), 1.24:1 on white: invisible boxes,
    // and a visitor hunting for where to type. So the border's colour is
    // MEASURED here rather than named, on both controls.
    for (const type of ["text", "textarea"] as const) {
      const { getByLabelText, unmount } = render(Field, { name: "a", label: "A", type });
      const cls = getByLabelText("A").getAttribute("class") ?? "";
      unmount();
      const borders = cls
        .split(/\s+/)
        .map((c) => paint(c, "border"))
        .filter((p): p is Paint => p !== undefined);
      expect(
        borders.map((p) => p.cls),
        `exactly one resting border colour on the ${type}`,
      ).toHaveLength(1);
      const [border] = borders;
      expect(border.rgb && border.alpha !== undefined, `${type}: ${border.cls} is unmeasured`).toBe(
        true,
      );
      for (const ground of ["background", "white", "light"]) {
        const under = parse(NAMED[ground])!;
        expect(
          contrast(over(border.rgb!, border.alpha!, under), under),
          `${type}: ${border.cls} on bg-${ground}`,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("keeps the forced-colors outline fallback on focus (Tailwind v4)", () => {
    // In Tailwind v4 `outline-none` resolves to `outline-style: none` and takes
    // the forced-colors fallback with it; `outline-hidden` keeps the 2px
    // transparent outline the forced-colors palette repaints. Under forced
    // colours the ring is dropped by the engine, so that outline is the only
    // focus affordance left.
    for (const type of ["text", "textarea"] as const) {
      const { getByLabelText, unmount } = render(Field, { name: "a", label: "A", type });
      const cls = (getByLabelText("A").getAttribute("class") ?? "").split(/\s+/);
      unmount();
      expect(
        cls.filter((c) => /(^|:)outline-none$/.test(c)),
        type,
      ).toEqual([]);
    }
  });

  it("draws a focus indicator on both controls", () => {
    // app.css's :focus-visible floor leaves form controls out — Field styles
    // its own — so once the outline is hidden, a ring or an outline under
    // focus is the only cue a keyboard user gets (WCAG 2.4.7). Which one, and
    // how wide, is the designer's call.
    for (const type of ["text", "textarea"] as const) {
      const { getByLabelText, unmount } = render(Field, { name: "a", label: "A", type });
      const cls = (getByLabelText("A").getAttribute("class") ?? "").split(/\s+/);
      unmount();
      const hidden = cls.some((c) => /(^|:)outline-(?:hidden|none|0)$/.test(c));
      const drawn = cls.some((c) =>
        /^focus(?:-visible)?:(?:(?:inset-)?ring(?:-(?:[1-9]\d*|\[[\d.]+px\]))?|outline(?:-(?:[1-9]\d*|solid|dashed|dotted|double))?)$/.test(
          c,
        ),
      );
      expect(!hidden || drawn, `${type} draws nothing on focus`).toBe(true);
    }
  });
});

// Modal.svelte finds its initial-focus target by `[autofocus]`; with none, the
// native dialog-focusing steps land on the first focusable child, which is the
// ✕ — the exit. Opt-in, and off by default so no page ever grabs focus on load
// by accident.
describe("Field autofocus", () => {
  it("carries no autofocus attribute unless asked", () => {
    const { getByLabelText } = render(Field, { name: "email", label: "Email" });
    expect((getByLabelText("Email") as HTMLInputElement).hasAttribute("autofocus")).toBe(false);
  });

  it("marks the control as the dialog's focus target when autofocus is set", () => {
    const { getByLabelText } = render(Field, {
      name: "name",
      label: "Name",
      autofocus: true,
    });
    expect((getByLabelText("Name") as HTMLInputElement).hasAttribute("autofocus")).toBe(true);
  });

  it("applies to the textarea as well as the input", () => {
    // The two controls are a standing source of one-sided fixes in this
    // component.
    const { getByLabelText } = render(Field, {
      name: "msg",
      label: "Message",
      type: "textarea",
      autofocus: true,
    });
    expect((getByLabelText("Message") as HTMLTextAreaElement).hasAttribute("autofocus")).toBe(true);
  });
});
