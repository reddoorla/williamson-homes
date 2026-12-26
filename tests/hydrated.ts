import { expect, type Page } from "@playwright/test";

/** Set on <html> by the root layout's onMount, so only a page whose client
 *  bundle ran has it. The server never renders it. */
export const HYDRATED = "html[data-hydrated]";

/** Long enough for a cold vite compile on a busy runner. */
export const HYDRATION_TIMEOUT = 15_000;

/** Go to `path` and wait until its client bundle has run. */
export async function gotoHydrated(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator(HYDRATED), `${path} hydrated`).toBeAttached({
    timeout: HYDRATION_TIMEOUT,
  });
}
