import { isFilled, type Content } from "@prismicio/client";
import type { PageDocument } from "../../prismicio-types";

export type HeaderTone = "light" | "dark";
type HeroPrimary = Content.PageHeroSlice["primary"];

/** Whether a PageHero shows its photo: a solid `background` drops it. */
export const heroHasPhoto = (hero: HeroPrimary) =>
  hero.background !== "teal" &&
  hero.background !== "primary" &&
  isFilled.image(hero.background_image);

/** The tone of a PageHero's text. Dark is only for a photo: on a solid ground
 *  it is 1.00:1 (primary) or 1.67:1 (teal), so `text_tone` is ignored there. */
export const heroTone = (hero: HeroPrimary): HeaderTone =>
  hero.text_tone === "dark" && heroHasPhoto(hero) ? "dark" : "light";

/** White on the teal ground is 4.59:1 at rest, so any hover fade fails AA. */
export const heroIsFlat = (hero: HeroPrimary) => hero.background === "teal";

const openingHero = (page: Pick<PageDocument, "data">): HeroPrimary | undefined => {
  const first = page.data.slices?.[0];
  return first?.slice_type === "page_hero" ? first.primary : undefined;
};

/** The tone of the header at the top of `page`: its opening hero's. */
export function headerToneFor(page: Pick<PageDocument, "data">): HeaderTone {
  const hero = openingHero(page);
  return hero ? heroTone(hero) : "dark";
}

/** Whether the header at the top of `page` sits on a ground that takes no
 *  hover fade. */
export function headerFlatFor(page: Pick<PageDocument, "data">): boolean {
  const hero = openingHero(page);
  return hero ? heroIsFlat(hero) : false;
}
