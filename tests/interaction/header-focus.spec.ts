import { expect, test, type Page } from "@playwright/test";
import { gotoHydrated, HYDRATION_TIMEOUT } from "../hydrated";

// The handoff between the page header and the sticky bar, in a real browser:
// jsdom does not honour `inert`, so SiteHeader.test.ts holds only the
// mechanism. Focus lost to an off-screen or inert link is what these catch.
// Every scroll position is taken from the page's own hero, and every wait is on
// a state the scroll produces.
const header = (page: Page) => page.locator("header[data-tone]");
const headerLink = (page: Page) => page.locator('.wh-hero-header a[href="/projects"]');
const stickyBar = (page: Page) => page.locator(".wh-sidekick");
const stickyLink = (page: Page) => page.locator('.wh-sidekick a[href="/projects"]');

const scrollTo = (page: Page, y: number) =>
  page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);

/** `screens` viewport heights below the bottom of the hero. */
const belowHero = (page: Page, screens: number) =>
  page.evaluate((screens) => {
    const hero = document.querySelector("#main-content [data-wh-hero]")!;
    return hero.getBoundingClientRect().bottom + window.scrollY + screens * window.innerHeight;
  }, screens);

async function scrollPastHero(page: Page) {
  await scrollTo(page, await belowHero(page, 1.5));
  await expect(header(page), "the page has scrolled past the hero").toHaveAttribute(
    "data-hero-out",
    "",
  );
}

/** The sticky bar comes in when the visitor scrolls back up, below the hero. */
async function bringInStickyBar(page: Page) {
  await scrollPastHero(page);
  await scrollTo(page, await belowHero(page, 1));
  await expect(stickyBar(page)).toHaveAttribute("aria-hidden", "false");
}

test.describe("header focus in a real browser (inert is honoured here, not in jsdom)", () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

  test(
    "a focused sticky-bar link hands focus to the same header link when the header returns",
    { tag: "@smoke" },
    async ({ page }) => {
      await gotoHydrated(page, "/");
      await bringInStickyBar(page);
      await stickyLink(page).focus();
      await expect(stickyLink(page)).toBeFocused();
      await scrollTo(page, 0);
      await expect(headerLink(page)).toBeFocused();
    },
  );

  test(
    "a focused header link keeps focus, and stays on screen, when the page scrolls past the hero",
    { tag: "@smoke" },
    async ({ page }) => {
      await gotoHydrated(page, "/");
      await headerLink(page).focus();
      await expect(headerLink(page)).toBeFocused();
      await scrollPastHero(page);
      // Tab goes to the next header link only if the header still holds focus:
      // from an inert header it would leave for the page.
      await page.keyboard.press("Tab");
      const next = page.locator('.wh-hero-header li:has(a[href="/projects"]) + li a');
      await expect(next).toBeFocused();
      // A header that is sliding away is still partly in view, so let the slide
      // finish before looking.
      await header(page).evaluate((el) =>
        Promise.allSettled(el.getAnimations({ subtree: true }).map((a) => a.finished)),
      );
      await expect(next).toBeInViewport();
    },
  );

  test(
    "a mouse click on a sticky-bar link navigates (nothing covers the bar)",
    { tag: "@smoke" },
    async ({ page }) => {
      await gotoHydrated(page, "/");
      await bringInStickyBar(page);
      await stickyLink(page).click();
      await expect(page).toHaveURL(/\/projects$/, { timeout: HYDRATION_TIMEOUT });
    },
  );

  test(
    "a pointer-focused header link (ctrl-click) does not pin the header, and the hidden header takes no focus",
    { tag: "@smoke" },
    async ({ page }) => {
      await gotoHydrated(page, "/");
      await headerLink(page).click({ modifiers: ["Control"] });
      await scrollPastHero(page);
      await expect(headerLink(page)).not.toBeInViewport();
      await headerLink(page).evaluate((a: HTMLElement) => a.focus());
      await expect(headerLink(page)).not.toBeFocused();
    },
  );
});
